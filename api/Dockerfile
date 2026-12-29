# The API. Build from the top folder: docker build -f api/Dockerfile .
# It needs DATABASE_URL and an address for bge-m3 in OLLAMA_URL. See api/.env.example.
FROM python:3.13-slim
RUN pip install --no-cache-dir uv
WORKDIR /srv/api
COPY api/pyproject.toml api/uv.lock ./
RUN uv sync --frozen --no-dev
COPY api/app ./app
COPY data /srv/data
# Download the reranker now, so that the first visitor does not wait for it
RUN uv run --no-dev python -c "from app.providers import _reranker; _reranker()"
RUN useradd --system app && chown -R app .cache
USER app
EXPOSE 8000
CMD [".venv/bin/python", "-m", "uvicorn", "app.main:app", "--host", "0.0.0.0", "--port", "8000"]
