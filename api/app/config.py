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
# Languages the model may write answers in; for the others it answers in English and the app says so. qwen3:8b called turmeric
# "तूर" (pigeon pea) in Hindi and wrote Marathi that made no sense, so it writes English only.
LLM_WRITES = os.environ.get("LLM_WRITES", {"ollama": "en", "anthropic": "en,hi,mr"}[LLM_PROVIDER]).split(",")
# US dollars for a million tokens in and out, for the spending cap. Local models cost nothing.
PRICE_IN, PRICE_OUT = (float(p) for p in os.environ.get("LLM_PRICE", {"ollama": "0,0", "anthropic": "4,20"}[LLM_PROVIDER]).split(","))

# Reads English only, which is enough because questions are translated first. A multilingual model took over 10 seconds.
RERANK_MODEL = os.environ.get("RERANK_MODEL", "Xenova/ms-marco-MiniLM-L-6-v2")
RERANK_THREADS = int(os.environ.get("RERANK_THREADS", "4"))  # on a 10-core i5-14400F, 4 threads took 1.1 s and 16 took 3.9 s
# Below this reranker score, the best passage does not answer the question. Set on the development questions.
MIN_SCORE = float(os.environ.get("MIN_SCORE", "-4"))

# Limits, so that a public demo cannot run up a bill
PER_MINUTE = int(os.environ.get("PER_MINUTE", "6"))
PER_DAY = int(os.environ.get("PER_DAY", "60"))
DAILY_LIMIT_USD = float(os.environ.get("DAILY_LIMIT_USD", "1"))
ALLOWED_ORIGINS = os.environ.get("ALLOWED_ORIGINS", "http://localhost:5173,http://127.0.0.1:5173,https://kanavt15.github.io").split(",")
BEHIND_PROXY = os.environ.get("BEHIND_PROXY") == "1"
