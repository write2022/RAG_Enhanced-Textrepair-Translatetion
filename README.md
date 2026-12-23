# AI-Text-Processor｜全栈 AI 翻译系统

## 效果展示

普通英文段落翻译
<img width="1279" height="707" alt="屏幕截图 2026-12-23 234733" src="https://github.com/user-attachments/assets/6909a347-0ddd-4010-9d3c-b4df3cd6e57f" />
复杂长句翻译
<img width="1280" height="705" alt="屏幕截图 2026-12-23 234947" src="https://github.com/user-attachments/assets/76c9bca7-0e98-40f1-87d7-d4276569764b" />
图片缺失文本中文补全
<img width="1280" height="703" alt="屏幕截图 2026-12-23 235313" src="https://github.com/user-attachments/assets/9d522325-2266-46f5-8165-b02fefda3501" />
图片缺失文本英文补全
<img width="1280" height="707" alt="屏幕截图 2026-12-23 235546" src="https://github.com/user-attachments/assets/0dee1f6b-6b24-408d-bd38-d78c373a1152" />
学术与正式文本翻译
<img width="1280" height="707" alt="屏幕截图 2026-12-23 235656" src="https://github.com/user-attachments/assets/e28d9114-ee33-4ce1-9b8a-9436292e3306" />
翻译历史页面展示
<img width="1279" height="705" alt="屏幕截图 2026-12-23 235734" src="https://github.com/user-attachments/assets/50386613-5f07-4140-afae-823f13df11ec" />
死信展示
<img width="1280" height="706" alt="屏幕截图 2026-12-23 235811" src="https://github.com/user-attachments/assets/d6f21e63-0707-4bc5-93be-ce145a7f038c" />


## 项目简介

AI-Text-Processor 是一个结合 Java 与 Python 的异步 AI 翻译系统。项目以 Spring Boot Gateway 作为任务接入层，由 RabbitMQ 负责异步消息分发，Python Worker 执行 OCR、文本预处理、术语检索和大模型翻译，并通过 PostgreSQL 与 Redis 管理任务状态和缓存结果。

项目重点不只是调用大模型完成翻译，而是围绕翻译任务构建完整的后端处理链路：任务接入、异步调度、文本质量预处理、术语约束、多候选结果选择以及任务状态管理。

## 核心特性

- **Java Gateway 与 Python Worker 解耦**：Java 负责接收请求、生成任务 ID、持久化任务并发布消息；Python 负责消费任务和执行 AI 处理流程。
- **异步任务处理**：通过 RabbitMQ 将 Web 请求与耗时翻译任务解耦，支持任务状态查询。
- **文本与图片翻译**：支持文本提交，以及图片上传后的 OCR 识别和翻译处理。
- **LangChain + LangGraph 预处理工作流**：在正式翻译前分析文本质量，对可能存在的 OCR 错误、异常断行或文本缺损进行判断，并根据校验结果决定是否采用修补文本。
- **面向翻译的 RAG**：使用 PostgreSQL + pgvector 存储术语知识，通过向量检索为翻译提供术语参考和一致性约束，而不是将 RAG 用作通用文档问答。
- **多候选翻译与结果选择**：生成多个翻译候选，再由模型对候选结果进行评价和选择。
- **缓存与失败任务处理**：使用 Redis 缓存翻译结果，并结合 RabbitMQ 死信队列处理失败消息。

## 系统架构

```mermaid
flowchart LR
    U[前端工作台] --> G[Spring Boot Gateway]
    G --> DB[(PostgreSQL)]
    G --> MQ[RabbitMQ]
    MQ --> W[Python Consumer]
    W --> C{Redis 缓存}
    C -->|命中| DB
    C -->|未命中| O[OCR / 文本预处理]
    O --> LG[LangChain + LangGraph]
    LG --> RAG[术语检索 RAG]
    RAG --> LLM[DeepSeek 多候选翻译与评价]
    LLM --> V[术语一致性检查]
    V --> R[(Redis)]
    V --> DB
    W -->|失败消息| DLQ[Dead Letter Queue]
```

### 模块职责

| 模块 | 主要职责 |
| --- | --- |
| Spring Boot Gateway | 接收文本或图片任务，生成任务 ID，保存任务记录并向 RabbitMQ 发布消息 |
| RabbitMQ | 在 Gateway 与 Python Worker 之间传递任务消息，并提供死信队列机制 |
| Python Consumer | 消费任务，协调缓存、OCR、文本预处理、RAG 和翻译流程 |
| LangChain | 组织模型调用、Prompt 和 Pydantic 结构化输出 |
| LangGraph | 管理预处理状态、节点执行和条件分支 |
| RAG | 从 PostgreSQL + pgvector 检索相关术语，为翻译提供参考约束 |
| Redis | 缓存翻译结果，减少重复请求带来的模型调用 |
| PostgreSQL | 保存任务数据和术语知识库 |

## 任务处理流程

### 文本翻译

1. 前端将文本和目标语言提交给 Spring Boot Gateway。
2. Gateway 生成独立任务 ID，将任务写入 PostgreSQL，并发布到 RabbitMQ。
3. Python Consumer 收到任务后检查 Redis 缓存。
4. 缓存未命中时，调用 LangChain + LangGraph 工作流分析输入文本，判断是否需要修补。
5. 根据预处理结果检索相关术语，再调用 DeepSeek 生成多个翻译候选。
6. 对候选结果进行评价和选择，并执行术语一致性检查。
7. 将处理结果写入 Redis 和 PostgreSQL，供前端查询。

### 图片 OCR 翻译

1. 前端上传图片和目标语言至 Gateway。
2. Gateway 保存图片并发布包含任务信息的消息。
3. Python Worker 调用 RapidOCR 识别图片文本。
4. 识别文本进入与文本翻译相同的预处理、术语检索和翻译流程。
5. 处理结果写入任务记录和缓存，前端通过任务查询接口获取结果。

## 关键技术说明

### LangChain + LangGraph：翻译前文本质量处理

该工作流位于正式翻译之前，主要处理输入文本质量问题，而不是替代原有 Consumer 或翻译链路。

- LangChain 用于组织模型调用、Prompt，并通过 Pydantic 约束结构化输出。
- LangGraph 将文本质量分析、修补判断和结果校验组织为可控的节点与条件分支。
- 对于 OCR 错字、异常断行等可能影响翻译的问题，工作流判断是否需要修补。
- 对无法可靠恢复的缺失内容，不应凭空补写；校验未通过时保留原始文本。

### RAG：翻译术语约束

项目中的 RAG 面向翻译场景，而非通用文档问答。术语数据存储在 PostgreSQL + pgvector 中，通过 BGE-M3 Embedding 和混合检索获取与输入相关的术语信息，为模型翻译提供参考，帮助保持专业术语的一致性。

### 多候选翻译与评价

翻译流程会生成多个候选结果，再通过模型评价选择候选文本，并进行术语一致性检查。这种方式用于尝试改善单次生成结果的不稳定性；模型评分属于自动评价机制，并不代表翻译质量得到绝对保证。

## API 入口

| 方法 | 路径 | 说明 |
| --- | --- | --- |
| POST | `/api/task/submit` | 提交文本翻译任务，接收文本和目标语言 |
| POST | `/api/task/upload` | 上传图片并提交 OCR 翻译任务 |
| GET | `/api/task/{taskId}` | 根据任务 ID 查询任务状态和结果 |

以上接口由 Spring Boot Gateway 提供。

## 项目结构

```text
.
├── java-gateway/             # Spring Boot 任务接入层
├── consumer.py               # Python RabbitMQ 消费与任务处理入口
├── translation_graph.py     # LangChain + LangGraph 文本预处理工作流
├── rag.py                    # 术语检索与 RAG 翻译支持
├── database.py               # Python 侧数据库相关操作
├── ocr.py                    # OCR 识别模块
├── ingest.py                 # 术语知识库数据导入
├── config.py                 # Python 配置
├── compose.yaml               # 容器编排配置
└── test/                      # 工作流相关测试
```

## 运行与配置说明

项目运行依赖 Java、Python、RabbitMQ、PostgreSQL（需启用 pgvector）和 Redis；图片翻译还需要 RapidOCR 相关依赖，模型处理需要配置对应的模型与 Embedding 服务访问参数。

请根据本地环境配置数据库连接、消息队列、Redis、模型 API 和 Embedding 服务参数。不要将 API Key、数据库密码等敏感信息提交到代码仓库。具体启动方式以仓库中的配置文件和各模块实际依赖为准。

## Docker 容器部署

项目提供了 Docker Compose 配置，用于容器化启动 **RabbitMQ、PostgreSQL（pgvector）和 Redis** 等基础设施服务。当前 `compose.yaml` 尚未将 Spring Boot Gateway、Python Consumer 和 Flask 前端打包为应用镜像，因此推荐采用“**Docker 运行基础设施 + 宿主机运行应用服务**”的部署方式。这样可以先使用容器管理有状态依赖，同时保留现有应用的启动和调试方式。

### 环境准备

- 已安装 Docker Engine 和 Docker Compose Plugin（或 Docker Desktop）。
- 已安装 JDK 21、Maven，以及 Python 运行环境。
- 已准备 SiliconFlow 和 DeepSeek API Key。
- 已克隆本项目，并进入仓库根目录。

### 1. 启动基础设施容器

在项目根目录执行：

```bash
docker compose up -d
```

Compose 会启动以下服务：

| 容器 | 镜像 | 宿主机端口 | 用途 |
| --- | --- | --- | --- |
| rabbitmq | `rabbitmq:3-management` | `5672`、`15672` | 异步消息队列及管理后台 |
| pg | `pgvector/pgvector:pg15` | `5432` | PostgreSQL 数据库及向量检索 |
| redis | `redis:7-alpine` | `6379` | 翻译结果缓存 |

查看容器状态：

```bash
docker compose ps
```

查看服务日志：

```bash
docker compose logs -f rabbitmq postgres redis
```

服务启动后，可以通过以下地址检查基础设施：

- RabbitMQ 管理后台：[`http://localhost:15672`](http://localhost:15672)，默认账号密码为 `guest / guest`。
- PostgreSQL：`localhost:5432`，默认数据库为 `ai_project`，账号密码为 `postgres / 123456`。
- Redis：`localhost:6379`。

> **注意：** 上述账号密码是仓库当前开发环境配置，仅用于本地演示。部署到公网或共享服务器前，请修改数据库和 RabbitMQ 凭据，并同步修改 Java、Python 两侧的连接配置；不要直接暴露管理端口。

### 2. 配置应用服务

如果 Java 和 Python 服务运行在宿主机上，当前配置可通过端口映射连接容器：

- Java Gateway：检查 `java-gateway/src/main/resources/application.yaml`，数据库地址为 `localhost:5432`，RabbitMQ 地址为 `localhost:5672`。
- Python Worker：在仓库根目录配置 `.env`，填写 `PG_DSN`、`SILICON_API_KEY` 和 `DEEPSEEK_API_KEY` 等参数。当前 Python 代码中的 Redis 和 RabbitMQ 连接地址使用本机地址（`localhost` / `127.0.0.1`），与上述宿主机运行方式相匹配。

请勿将真实 API Key 或生产环境密码提交到 Git 仓库。

### 3. 初始化数据库与术语数据

基础设施容器启动后，在宿主机的 Python 虚拟环境中执行：

```bash
python ingest.py
```

该脚本会执行数据库迁移，并导入 `kb_data/` 中的术语数据及其向量。若只需要初始化数据库表结构，可执行：

```bash
python -c "from database import run_migrations; run_migrations()"
```

### 4. 启动应用服务

保持 Docker 容器运行，在项目根目录分别启动 Python Worker、死信处理 Worker 和 Flask 页面服务，并在 `java-gateway/` 目录启动 Java Gateway：

```bash
# 终端 1：Python 翻译任务消费者
python consumer.py

# 终端 2：死信队列持久化 Worker
python dlq_worker.py

# 终端 3：Flask 页面及历史/死信管理接口
python app.py

# 终端 4：进入 java-gateway 目录后启动
mvn spring-boot:run
```

启动后访问：

- 前端工作台：`http://127.0.0.1:5000`
- Java Gateway：`http://localhost:8081`
- RabbitMQ 管理后台：`http://localhost:15672`

当前前端的文本和图片任务提交由 Java Gateway 处理；历史记录、死信列表及死信重投功能仍依赖 Flask 服务，因此不要在当前版本中关闭 Flask。

### 5. 数据持久化与停止服务

当前 Compose 为 PostgreSQL 和 Redis 配置了命名卷：

- `pg_data`：保存 PostgreSQL 数据。
- `redis_data`：保存 Redis 持久化数据。

停止并移除容器（保留命名卷中的数据）：

```bash
docker compose down
```

重新启动：

```bash
docker compose up -d
```

如需**连同数据库和缓存数据一起删除**，才执行：

```bash
docker compose down -v
```

执行 `down -v` 会删除 Compose 管理的命名卷，请谨慎操作。

### 容器化部署边界

当前仓库的 Docker Compose 负责启动中间件依赖，应用服务仍按上述步骤在宿主机运行；仓库目前没有提供 Gateway、Python Worker 或 Flask 的应用镜像和 Dockerfile。因此，这不是“一条命令启动全部应用”的完整容器化方案。

如果后续将应用服务也放入 Docker 容器，需要进一步补充各应用的 Dockerfile 和 Compose service，并同步调整服务间连接地址：容器之间应使用 Compose 服务名通信，而不是 `localhost`。此外，Java Gateway 接收的图片文件需要让 Python Worker 读取，两个容器必须挂载同一个共享目录或接入共享文件存储，否则图片 OCR 任务无法访问上传文件。

## 设计边界

- Gateway 负责任务接入和消息发布，不承载 OCR、RAG 或大模型翻译逻辑。
- Python Worker 负责实际 AI 处理；LangChain + LangGraph 只承担翻译前的文本质量分析与修补决策。
- RAG 的核心用途是翻译术语检索与一致性约束，不是通用知识库问答。
- 文本修补以可判断、可校验为前提；对于无法可靠还原的信息，不进行猜测性补全。
- 多候选评分是模型辅助选择机制，仍需结合实际翻译样例评估效果。
