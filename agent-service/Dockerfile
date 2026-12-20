FROM python:3.14-slim
WORKDIR /app
ENV PYTHONDONTWRITEBYTECODE=1 PYTHONUNBUFFERED=1 UV_LINK_MODE=copy
RUN pip install --no-cache-dir -i https://pypi.tuna.tsinghua.edu.cn/simple uv==0.13.5
COPY pyproject.toml uv.lock ./
RUN uv sync --frozen --no-dev --no-install-project --no-cache
COPY app ./app
COPY resources ./resources
COPY scripts ./scripts
COPY data ./data
USER 10001:10001
CMD ["/app/.venv/bin/uvicorn","app.main:app","--host","0.0.0.0","--port","8001"]
