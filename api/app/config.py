"""Settings, all from environment variables. Nothing secret has a default."""
import os
from pathlib import Path

ROOT = Path(__file__).resolve().parents[2]
DATA = ROOT / "data"
CACHE = ROOT / "api" / ".cache"

DATABASE_URL = os.environ.get("DATABASE_URL", "")
OLLAMA_URL = os.environ.get("OLLAMA_URL", "http://127.0.0.1:11434")
EMBED_MODEL = os.environ.get("EMBED_MODEL", "bge-m3")
# 'ollama' runs a local model and needs no key. 'anthropic' reads ANTHROPIC_API_KEY.
LLM_PROVIDER = os.environ.get("LLM_PROVIDER", "ollama")
LLM_MODEL = os.environ.get("LLM_MODEL", {"ollama": "qwen3:8b", "anthropic": "claude-opus-5-6"}[LLM_PROVIDER])
# US dollars for a million tokens in and out, for the spending cap. Local models cost nothing.
PRICE_IN, PRICE_OUT = (float(p) for p in os.environ.get("LLM_PRICE", {"ollama": "0,0", "anthropic": "4,20"}[LLM_PROVIDER]).split(","))

RERANK_MODEL = os.environ.get("RERANK_MODEL", "BAAI/bge-reranker-v2-m3-int8")
# Below this reranker score, the best passage does not answer the question. Set on the development questions.
MIN_SCORE = float(os.environ.get("MIN_SCORE", "-4"))
