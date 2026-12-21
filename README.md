# 保险智管家 · AnXinBao MultiAgent

保险智管家是一个保险商城与多工作流客服的学习项目。商城包含用户认证、产品查询、保费试算、保险方案、保单、理赔和订单。客服用 LangGraph 路由用户意图，以 SSE 推送回复，支持基于保险条款的 RAG 检索。

## 项目结构

| 目录 | 内容 |
| --- | --- |
| `frontend/` | React、TypeScript 和 Ant Design 前端 |
| `agent-service/` | FastAPI 业务接口、LangGraph 客服和 RAG 导入脚本 |
| `deploy/` | PostgreSQL、Milvus、对象存储及初始化 SQL |

前端入口位于 `frontend/src/main.tsx`。路由和商城外框放在 `app/`，业务模块放在 `features/`，公共请求、模型和组件放在 `shared/`，图标与品牌资源放在 `assets/`。在 `frontend/` 运行 `node --test tests/citations.test.mjs` 可以验证引用溯源。

## 本地运行

需要 Python 3.14、uv、Node.js 和 Docker Compose。

1. 将 `deploy/.env.example` 复制为 `deploy/.env`，填写 `POSTGRES_PASSWORD` 和 `MINIO_ROOT_PASSWORD`。将 `deploy/milvus/user.yaml.example` 复制为 `deploy/milvus/user.yaml`，保留示例占位值即可，当前重排由后端调用。在 `deploy/` 下运行 `docker compose up -d`。
2. 将 `agent-service/.env.example` 复制为 `agent-service/.env`，填写数据库密码、JWT 签名密钥、DeepSeek API Key、DashScope API Key 和 MinerU Token。数据库密码要与部署配置一致。如果 Docker 运行在虚拟机上，修改 `DB_HOST` 和 `MILVUS_HOST`。
3. 在 `agent-service/` 下运行 `uv sync --locked`，再运行 `uv run python -m app.main`。后端默认监听 `8001`，接口文档位于 `/docs`。
4. 在 `frontend/` 下运行 `npm ci` 和 `npm run dev`。打开 [本地商城](http://localhost:5173/)，注册测试账号。

## 导入条款知识库

条款 PDF 放在 `agent-service/data/raw/kb/`，文件名与产品记录中的 `clause_name` 对应。在 `agent-service/` 下运行：

```bash
uv run python scripts/ingest_rag.py
```

脚本会解析条款、生成向量，将子块写入 Milvus，并将父块写入 PostgreSQL。初始化数据用于教学演示。

## 检索和演示

- 条款查询按产品过滤，融合稠密向量和 BM25 检索结果。应用层使用 DashScope 对最多 20 个候选子块精排，失败时回退到 RRF 顺序，再按父块编号去重。
- 远程 Milvus 可通过 `MILVUS_URI` 和 `MILVUS_TOKEN` 配置。本地模式保留 `MILVUS_HOST` 和 `MILVUS_PORT`。服务与导入脚本应使用同一集群和 PostgreSQL 数据库。
- 订单模拟支付结果按账号保存在当前浏览器。取消订单调用后端，结果不明确时回查一次。请使用虚构信息演示。

- 12 款产品均提供教学模拟试算。登录后选择产品、填写试算信息，再用本人账户生成的报价创建订单。保费和支付状态仅供演示。
- 已有数据库需要补齐试算模板时，先备份并使用业务角色执行 `deploy/postgres/init/03-demo-product-pricing.sql`。脚本保留已启用的配置。

## Ubuntu 单机部署

以下配置使用外部 Milvus，适用于首次部署。已有数据库请先备份并沿用原有密码，初始化 SQL 只在空数据目录执行。

1. 在仓库根目录运行 `(cd frontend && npm ci && npm run build)`，然后进入 `deploy/production`，后续命令在此目录执行。
2. 为部署用户创建权限为 700 的 `/etc/apps/anxinbao`，准备 `/srv/data/anxinbao/postgres` 数据目录。运行 `sh init-config.sh` 生成 db.env 和 app.env，已有配置不会被覆盖。
3. 在服务器的 app.env 填写模型、解析服务和 Milvus 连接信息。不要将凭据放进仓库。执行以下命令启动数据库、导入条款并启动应用。已导入的知识库无需重复导入。

```bash
dc() { sudo docker compose --env-file /etc/apps/anxinbao/db.env --profile app "$@"; }
dc up -d --wait postgres
dc build backend
dc run --rm --no-deps --user "$(id -u):$(id -g)" -v /etc/apps/anxinbao/app.env:/app/.env:ro backend /app/.venv/bin/python scripts/ingest_rag.py
dc up -d backend web
```

前端默认仅监听服务器本机的 8080 端口，数据库和 API 不发布宿主机端口。`install-gateway.sh` 和 `install-backup.sh` 是可选的独立运维脚本，执行前请核对端口、目录和容器名称。
