# 甄嬛 AI 聊天 Demo

微信风格的「密码登录 + 甄嬛 AI 聊天 + 联系人」演示项目，AI 部分使用**自己微调的 Qwen3-8B** 本地推理。

前端原生 HTML / CSS / JavaScript，后端 Node.js + MySQL（无 Web 框架，使用 Node 内置 `http`），模型服务通过 OpenAI 兼容接口接入。

## 两种运行模式

| 模式 | 模型 | 需要网络 | 适用 |
|---|---|---|---|
| **本地微调模型**（推荐演示） | Qwen3-8B + LoRA，量化后 4.68 GB | 不需要 | 离线演示、可控、零 API 费用 |
| 云端百炼 API | `qwen-plus` | 需要 | 对比基线、无需显卡 |

切换只改 `.env` 三行，代码不用动。

## 快速开始

### 0. 环境要求

| 依赖 | 版本 | 说明 |
|---|---|---|
| Node.js | 20+ | 实测 v24.22.0 |
| MySQL | 8+ | 服务设为自动启动 |
| NVIDIA 显卡 | 显存 ≥ 6 GB | 跑本地模型用；实测 RTX 4060 Laptop 8 GB |

### 1. 安装依赖

```powershell
npm install
```

### 2. 准备数据库

首次使用或换机器：

```powershell
$env:MYSQL_ADMIN_USER='root'
$env:MYSQL_ADMIN_PASSWORD='你的MySQL管理员密码'
npm run db:setup
Remove-Item Env:MYSQL_ADMIN_PASSWORD
```

### 3. 配置 `.env`

```ini
# 本地微调模型
QWEN_BASE_URL=http://127.0.0.1:8000/v1
QWEN_MODEL=qwen-zhenhuan
QWEN_API_KEY=local

HOST=127.0.0.1
PORT=3000

DB_HOST=127.0.0.1
DB_PORT=3306
DB_NAME=zhenhuan_chat
DB_USER=zhenhuan_app
DB_PASSWORD=...
```

> `QWEN_API_KEY` 不能留空——`server/qwen.js` 会检查，空值直接返回 503。接本地服务时填任意非空值即可。

### 4. 启动

**一键启动（推荐）**：

```powershell
.\demo.bat
```

它依次完成：检查文件 → 清理残留进程 → 启动模型服务并等待就绪 → 检查 `.env` → 启动网页 → 打开浏览器。

**手动启动（两个窗口，顺序不能反）**：

```powershell
.\start-model.bat     # 先启动模型，等出现 listening on http://127.0.0.1:8000
.\start-app.bat       # 再启动网页，会自动检查 8000 端口
```

访问 <http://127.0.0.1:3000>

演示账号：

| 项目 | 值 |
| --- | --- |
| 账号 | `root` |
| 密码 | `123456` |

密码以 scrypt 哈希存储，不是明文。

## 模型部分

### 训练概况

| 项 | 值 |
|---|---|
| 底座模型 | Qwen3-8B |
| 微调方式 | **SFT + LoRA**（`finetuning_type: lora`，仅 0.53% 参数可训练：43,646,976 / 8,234,382,336） |
| 数据 | 训练 2894 条 / 验证 362 条 / 测试 361 条 |
| 训练规模 | 2 epoch，362 步，batch 4 × 累积 4 |
| 超参 | lr 1e-4，cosine，cutoff_len 1536，LoRA r=16 / alpha=32 / target=all |
| 产物 | adapter 166 MB → 合并为 bf16 → 量化 Q4_K_M **4.68 GB** |
| 推理速度 | RTX 4060 Laptop 约 33 token/s |

**监督信号只落在 assistant 回复上**，system 人设与 user 提问全部 `-100`。这一点由 `training/scripts/check_mask.py` 用真实分词器校验，掩码错误会导致训练白跑。

### 模型文件

| 文件 | 位置 | 大小 |
|---|---|---|
| 量化模型 | `D:\models\zhenhuan\zhenhuan-q4_k_m.gguf` | 4.68 GB |
| LoRA adapter（备份） | `D:\models\zhenhuan\qwen3-8b-lora\adapter_model.safetensors` | 166 MB |

> 这两个文件**不在仓库里**（`.gitignore` 已排除 `*.gguf`），需要单独保存。

### 模型服务

```powershell
cd D:\tools\llama.cpp
.\llama-server.exe -m D:\models\zhenhuan\zhenhuan-q4_k_m.gguf `
  --host 127.0.0.1 --port 8000 -c 4096 --parallel 1 -ngl 99 `
  --jinja --reasoning-budget 0 -a qwen-zhenhuan
```

参数含义：

| 参数 | 作用 | 不这么设的后果 |
|---|---|---|
| `-ngl 99` | 全部层放 GPU | 退回 CPU，慢 10 倍 |
| `--parallel 1` | 单并发槽 | 默认 4 槽 × 4096 上下文，KV 缓存翻 4 倍，8 GB 显存爆 |
| `--jinja` | 用模型自带 chat template | Qwen 对话格式错乱 |
| **`--reasoning-budget 0`** | **关闭 Qwen3 思考模式** | **只输出 `<think>` 内容，API `content` 为空，页面显示空白** |
| `-a qwen-zhenhuan` | 接口里的模型名 | 与 `.env` 的 `QWEN_MODEL` 不一致会报 model not found |

替代方案：用 `--chat-template-file training\config\qwen3-nothink.jinja` 覆盖模板，效果等价。

### 模型评估

```powershell
# 微调后（带人设）
python training\scripts\eval_local.py --url http://127.0.0.1:8000/v1 --model qwen-zhenhuan `
  --data training\data\test.jsonl --limit 50 --out eval_ft.csv

# 同一模型，去掉 system prompt（看人设依赖度）
python training\scripts\eval_local.py --url http://127.0.0.1:8000/v1 --model qwen-zhenhuan `
  --data training\data\test.jsonl --limit 50 --no-system --out eval_nosys.csv
```

输出指标：

| 指标 | 含义 |
|---|---|
| `rouge_l` | 与标准答案的字符级 LCS 召回率；角色扮演 0.2–0.4 属正常 |
| `repeat` | 重复 4-gram 占比，越高越像复读机 |
| `viol` | 是否跳戏（AI / 模型 / 电视剧 / 演员…）或空回复 |
| `len` | 回答字数，对照 `gold_len` 看长度是否跑偏 |

## 训练自己的模型

完整流程见 [training/README.md](training/README.md)。核心脚本：

| 脚本 | 作用 |
|---|---|
| `training/scripts/prepare_dataset.py` | 从 `huanhuan/` 生成去重、按提问分组的 JSONL |
| `training/scripts/process_func.py` | Qwen 适配的掩码逻辑（只对 assistant 计 loss） |
| `training/scripts/check_mask.py` | 用真实分词器校验掩码，**训练前必跑** |
| `training/scripts/train_qlora.py` | 训练入口（transformers + peft + Trainer） |
| `training/scripts/merge_lora.py` | 合并 adapter 到 bf16 完整模型 |
| `training/scripts/export_gguf.sh` | 合并 → 转 GGUF → 量化 Q4_K_M 一条龙 |
| `training/scripts/eval_compare.py` | 底座 vs 微调 输出对照 |
| `training/scripts/eval_local.py` | 对运行中的服务批量打分 |
| `training/scripts/make_ollama_modelfile.py` | 生成 Ollama Modelfile（含人设 SYSTEM） |
| `training/scripts/upload_to_cloud.ps1` | 一键上传数据与脚本到云主机 |

训练在 24 GB 云 GPU 上完成（约 25 分钟，¥3 左右），也可在本机 8 GB 显卡上跑 4B 版本的 QLoRA。

## 数据库

数据库名：`zhenhuan_chat`，连接配置位于 `.env`。

应用使用专用账号 `zhenhuan_app`，只有 `SELECT / INSERT / UPDATE / DELETE` 权限；MySQL 管理员密码不会写入代码或 `.env`。

数据表：

- `users`：账号、scrypt 密码哈希、显示名称、最后登录时间
- `auth_sessions`：登录会话，只保存 token 的 SHA-256 哈希
- `conversations`：用户与角色之间的会话
- `messages`：逐条聊天记录

### 新增用户

```powershell
npm run user:create -- <用户名> <密码> <显示名称>
```

用户名 3～32 位字母/数字/下划线，密码至少 8 位，每个用户有独立聊天记录。

### 清空聊天记录

```powershell
npm run chat:clear                     # 清空所有用户
npm run chat:clear -- --user root      # 只清空指定用户
```

清空后会话回到空状态，不会自动写入开场白。

## 接口

### 登录与会话

- `POST /api/auth/login`：账号密码登录，成功后设置 HttpOnly Cookie
- `GET /api/auth/me`：获取当前用户
- `POST /api/auth/logout`：删除登录会话

### 聊天

- `GET /api/chat/history`：读取当前用户聊天记录
- `DELETE /api/chat/history`：清空记录，会话回到空状态（无默认开场白）
- `POST /api/chat/stream`：发送消息，SSE 流式返回

SSE 事件：`meta`（模型、人设版本）、`delta`（增量文本）、`done`（完整回复、消息 ID、token 用量）、`error`。

聊天接口必须携带有效登录 Cookie，上下文按 `user_id` 从 MySQL 读取，用户间数据隔离。

## 文件结构

```text
.
├── index.html / styles.css / app.js   # 前端
├── server.js                          # Web 服务 + API 路由
├── server/
│   ├── config.js                      # 模型、数据库、会话、限流配置
│   ├── persona.js                     # 甄嬛人设（717 字系统提示词）
│   ├── qwen.js                        # OpenAI 兼容接口适配器
│   ├── db.js / auth.js / passwords.js
│   ├── chat-store.js                  # 会话与消息持久化
│   ├── create-user.js / db-setup.js / schema.sql
│   └── env.js
├── start-demo.ps1 / demo.bat          # 一键启动演示环境
├── start-model.bat                    # 只启动模型服务
├── start-app.bat                      # 只启动网页
├── training/                          # 数据、脚本、训练配置
│   ├── data/                          # train / validation / test JSONL
│   ├── scripts/                       # 数据、训练、评估脚本
│   ├── config/                        # QLoRA、导出、免思考模板
│   └── stats/                         # 数据统计报告
├── huanhuan/                          # 原始训练数据（不通过 HTTP 暴露）
├── assets/ screenshots/
└── .env                               # 私密配置，已被 Git 忽略
```

## 常见问题

| 现象 | 原因 | 处理 |
|---|---|---|
| 页面 502 | 模型服务没启动 / 窗口被关 | 重新双击 `start-model.bat` |
| 页面 503 `AI_NOT_CONFIGURED` | `QWEN_API_KEY` 为空 | `.env` 填 `local` |
| 回复空白 | 思考模式没关 | 启动参数加 `--reasoning-budget 0` |
| 回复"我是通义千问" | system prompt 没送到模型 | 检查 `server.js` 的 `messages` 构造 |
| `cublas64_12.dll not found` | 缺 CUDA 运行库 | 解压 `cudart-llama-bin-win-cuda-*.zip` 到同目录 |
| `CUDA error: out of memory` | 显存不足 | `-c 2048`，或关掉 ChatGPT 客户端等占显存的程序 |
| 3000 端口被占 | 上次 node 未退出 | `Stop-Process -Name node -Force` |

## 已知限制

- **偶发答非所问**：训练集存在 50 组「同一提问多种回答」、`你是谁?` 重复 102 次等高频样本，模型倾向记忆固定搭配而非理解问题。
- **回答偏短**：训练数据平均 27 字，模型会稳定输出 1–3 句，长回答能力弱于底座。
- **未完成的对比**：`eval_local.py` 指标已可跑，但 base / 微调 的 50 条完整对照与人工评分尚未完成，当前质量判断以抽样观察为主。
- 单轮训练数据，多轮上下文靠推理时的历史消息拼接，不是训练得来的能力。

## 已实现

- 数据库账号密码登录，密码哈希存储
- HttpOnly 会话 Cookie
- 每个用户独立的聊天记录
- 甄嬛角色 AI 对话，SSE 流式输出
- 聊天记录持久化、重新登录后恢复
- 右键菜单清理聊天记录、联系人页、移动端适配
- 静态文件白名单，不暴露 `.env`、`server/`、`training/` 或训练数据
- 登录限流、聊天限流、消息长度限制
- **Qwen3-8B 的 SFT + LoRA 微调，本地 GGUF 推理，不依赖外部 API**

## 安全提示

- 请勿把 API Key、MySQL 管理员密码发到聊天、截图或前端代码中。
- 已经公开的千问 Key 和 MySQL 管理员密码应立即更换。
- `.env` 已被 `.gitignore` 忽略，不要强制提交。
- 演示账号 `root / 123456` 与登录页自动填入仅用于本地演示，正式使用请删除或修改。
- 生产环境建议 HTTPS、`COOKIE_SECURE=true`、更严格的 CORS 与反向代理限流；本地 MySQL 连接使用 `allowPublicKeyRetrieval`，生产应改用 TLS。
- `training/data/` 含剧本对白，仓库为公开状态时请勿提交该目录。
