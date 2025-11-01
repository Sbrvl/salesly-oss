FROM python:3.13-slim-trixie AS build
COPY --from=ghcr.io/astral-sh/uv:0.11 /uv /bin/uv
ENV UV_COMPILE_BYTECODE=1 UV_LINK_MODE=copy UV_PYTHON_DOWNLOADS=never UV_NO_CACHE=1
WORKDIR /app
COPY pyproject.toml uv.lock ./
RUN uv sync --locked --no-dev --no-install-project
# Bake the embedding model into the image so a cold start never downloads it.
ARG EMBEDDING_MODEL=BAAI/bge-small-en-v1.5
RUN .venv/bin/python -c "import sys; from fastembed import TextEmbedding; TextEmbedding(sys.argv[1], cache_dir='/opt/fastembed')" "$EMBEDDING_MODEL"
COPY README.md ./
COPY src ./src
RUN uv sync --locked --no-dev --no-editable

FROM python:3.13-slim-trixie
ARG EMBEDDING_MODEL=BAAI/bge-small-en-v1.5
RUN useradd --system --uid 10001 --no-create-home coach
COPY --from=build --chown=coach:coach /app/.venv /app/.venv
COPY --from=build --chown=coach:coach /opt/fastembed /opt/fastembed
ENV PATH="/app/.venv/bin:$PATH" PYTHONUNBUFFERED=1 \
    EMBEDDING_MODEL=$EMBEDDING_MODEL EMBEDDING_CACHE_DIR=/opt/fastembed HF_HUB_OFFLINE=1
USER coach
EXPOSE 8000
HEALTHCHECK --interval=30s --timeout=3s CMD ["python", "-c", "import urllib.request; urllib.request.urlopen('http://127.0.0.1:8000/healthz')"]
CMD ["uvicorn", "--factory", "coach.main:app_from_env", "--host", "0.0.0.0", "--port", "8000", "--no-access-log"]
