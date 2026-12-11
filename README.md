# 安心保 · AnXinBao MultiAgent

安心保是一个保险商城与多工作流客服的学习项目。商城包含用户认证、产品查询、保费试算、保险方案、保单、理赔和订单。客服用 LangGraph 路由用户意图，以 SSE 推送回复，支持基于保险条款的 RAG 检索。

## 项目结构

| 目录 | 内容 |
| --- | --- |
| `frontend/` | React、TypeScript 和 Ant Design 前端 |
| `agent-service/` | FastAPI 业务接口、LangGraph 客服和 RAG 导入脚本 |
| `deploy/` | PostgreSQL、Milvus、对象存储及初始化 SQL |

## 本地运行

需要 Python 3.14、uv、Node.js 和 Docker Compose。

1. 将 `deploy/.env.example` 复制为 `deploy/.env`，填写 `POSTGRES_PASSWORD` 和 `MINIO_ROOT_PASSWORD`。将 `deploy/milvus/user.yaml.example` 复制为 `deploy/milvus/user.yaml`，填入用于重排的千问 AI 平台 API Key。在 `deploy/` 下运行 `docker compose up -d`。
2. 将 `agent-service/.env.example` 复制为 `agent-service/.env`，填写数据库密码、JWT 签名密钥、DeepSeek API Key、DashScope API Key 和 MinerU Token。数据库密码要与部署配置一致。如果 Docker 运行在虚拟机上，修改 `DB_HOST` 和 `MILVUS_HOST`。
3. 在 `agent-service/` 下运行 `uv sync --locked`，再运行 `uv run python -m app.main`。后端默认监听 `8001`，接口文档位于 `/docs`。
4. 在 `frontend/` 下运行 `npm ci` 和 `npm run dev`。打开 [本地商城](http://localhost:5173/)，注册测试账号。

## 导入条款知识库

条款 PDF 放在 `agent-service/data/raw/kb/`，文件名与产品记录中的 `clause_name` 对应。在 `agent-service/` 下运行：

```bash
uv run python scripts/ingest_rag.py
```

脚本会解析条款、生成向量，将子块写入 Milvus，并将父块写入 PostgreSQL。初始化数据用于教学演示。
