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

## 设计边界

- Gateway 负责任务接入和消息发布，不承载 OCR、RAG 或大模型翻译逻辑。
- Python Worker 负责实际 AI 处理；LangChain + LangGraph 只承担翻译前的文本质量分析与修补决策。
- RAG 的核心用途是翻译术语检索与一致性约束，不是通用知识库问答。
- 文本修补以可判断、可校验为前提；对于无法可靠还原的信息，不进行猜测性补全。
- 多候选评分是模型辅助选择机制，仍需结合实际翻译样例评估效果。
