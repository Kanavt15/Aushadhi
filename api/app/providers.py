"""The embedding, reranking and language models, each behind one small function set chosen by environment variables."""
import json
from collections.abc import Iterator
from dataclasses import dataclass
from functools import cache

import httpx
from pydantic import BaseModel

from . import config


def embed(texts: list[str]) -> list[list[float]]:
    """Vectors for texts in any of the three languages. bge-m3 is multilingual, so a Hindi question finds English text."""
    out: list[list[float]] = []
    with httpx.Client(base_url=config.OLLAMA_URL, timeout=300) as http:
        for i in range(0, len(texts), 64):
            reply = http.post("/api/embed", json={"model": config.EMBED_MODEL, "input": texts[i : i + 64], "truncate": True, "keep_alive": "10m"})
            out += reply.raise_for_status().json()["embeddings"]
    return out


@cache
def _reranker():
    from fastembed.rerank.cross_encoder import TextCrossEncoder  # slow to import, so only when it is used

    return TextCrossEncoder(config.RERANK_MODEL, cache_dir=str(config.CACHE / "models"), threads=config.RERANK_THREADS)


def rerank(question: str, texts: list[str]) -> list[float]:
    """Reads the question and each text together and scores how well they fit. Slower than comparing vectors, but more exact."""
    return list(_reranker().rerank(question, texts, batch_size=16))


@dataclass
class Usage:
    tokens_in: int = 0
    tokens_out: int = 0

    @property
    def cost(self) -> float:
        return (self.tokens_in * config.PRICE_IN + self.tokens_out * config.PRICE_OUT) / 1e6


def write(system: str, prompt: str, shape: type[BaseModel], usage: Usage, effort: str = "low") -> Iterator[str]:
    """Streams JSON text in the given shape. Raises ModelError when the model gives no usable answer."""
    yield from {"ollama": _ollama, "anthropic": _anthropic}[config.LLM_PROVIDER](system, prompt, shape, usage, effort)


class ModelError(Exception):
    pass


def _ollama(system: str, prompt: str, shape: type[BaseModel], usage: Usage, effort: str) -> Iterator[str]:
    body = {
        "model": config.LLM_MODEL, "think": False, "keep_alive": "10m", "format": shape.model_json_schema(),
        "messages": [{"role": "system", "content": system}, {"role": "user", "content": prompt}],
        # Small models can repeat themselves without end in Marathi, so repeats cost and the length is limited.
        # use_mmap reads the weights from the disk cache. Without it, Windows also held a second copy in memory: 14.9 GB, not 7.4.
        "options": {"temperature": 0, "num_ctx": 12288, "use_mmap": True, "num_predict": 1200, "repeat_penalty": 1.1, "repeat_last_n": 128},
    }
    try:
        with httpx.stream("POST", f"{config.OLLAMA_URL}/api/chat", json=body, timeout=180) as reply:
            reply.raise_for_status()
            for line in reply.iter_lines():
                part = json.loads(line)
                if part.get("done"):
                    usage.tokens_in += part.get("prompt_eval_count", 0)
                    usage.tokens_out += part.get("eval_count", 0)
                    if part.get("done_reason") == "length":
                        raise ModelError("the answer was cut off")
                yield part["message"]["content"]
    except httpx.HTTPError as error:
        raise ModelError(type(error).__name__) from error


def _anthropic(system: str, prompt: str, shape: type[BaseModel], usage: Usage, effort: str) -> Iterator[str]:
    import anthropic

    try:
        with anthropic.Anthropic().beta.messages.stream(
            model=config.LLM_MODEL, max_tokens=8000, system=system, messages=[{"role": "user", "content": prompt}],
            output_format=shape, output_config={"effort": effort},
            # If a safety filter wrongly declines a question about plants, the API retries it on another model.
            betas=["server-side-fallback-2026-07-01"], fallbacks="default",
        ) as stream:
            yield from stream.text_stream
            final = stream.get_final_message()
    except (anthropic.APIError, ValueError) as error:  # ValueError: JSON that does not fit the shape
        raise ModelError(type(error).__name__) from error
    usage.tokens_in += final.usage.input_tokens
    usage.tokens_out += final.usage.output_tokens
    if final.stop_reason != "end_turn":
        raise ModelError(final.stop_reason or "no answer")
