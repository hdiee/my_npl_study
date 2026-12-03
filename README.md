# WeChat Web Demo

微信风格的「密码登录 + 甄嬛 AI 聊天 + 联系人」演示项目。

前端使用原生 HTML / CSS / JavaScript，后端使用 Node.js + MySQL，AI 接入千问 OpenAI 兼容接口。

## 运行

要求：

- Node.js 20+
- MySQL 8+
- 已安装依赖：`npm install`

启动：

```powershell
node server.js
```

访问：

```text
http://localhost:3000
```

演示账号：

| 项目 | 值 |
| --- | --- |
| 账号 | `root` |
| 密码 | `123456` |

演示账号已保存在 MySQL 中，密码以 scrypt 哈希形式存储，不是明文。

## 数据库

数据库名：`zhenhuan_chat`

连接配置位于 `.env`：

```text
DB_HOST=127.0.0.1
DB_PORT=3306
DB_NAME=zhenhuan_chat
DB_USER=zhenhuan_app
DB_PASSWORD=...
```

应用使用专用数据库账号 `zhenhuan_app`，只有 `SELECT / INSERT / UPDATE / DELETE` 权限。MySQL 管理员账号和密码不会写入代码或 `.env`。

数据表：

- `users`：用户账号、scrypt 密码哈希、显示名称、最后登录时间
- `auth_sessions`：登录会话，只保存 token 的 SHA-256 哈希
- `conversations`：用户与角色之间的会话
- `messages`：逐条聊天记录，关联到用户会话

### 初始化数据库

如果换一台机器或重新创建数据库：

```powershell
$env:MYSQL_ADMIN_USER='root'
$env:MYSQL_ADMIN_PASSWORD='你的MySQL管理员密码'
npm run db:setup
Remove-Item Env:MYSQL_ADMIN_PASSWORD
```

`db:setup` 会：

1. 创建 `zhenhuan_chat` 数据库；
2. 创建受限应用账号 `zhenhuan_app`；
3. 创建所有表；
4. 创建演示账号 `root / 123456`；
5. 将数据库连接信息写入 `.env`。

MySQL 管理员密码只用于这一条命令，不会落盘。

### 新增用户

```powershell
npm run user:create -- <用户名> <密码> <显示名称>
```

示例：

```powershell
npm run user:create -- huanfen StrongPass123 "甄嬛迷"
```

用户名要求 3～32 位字母、数字或下划线；新用户密码至少 8 位。每个用户都有独立的聊天记录。

## 登录与会话

- `POST /api/auth/login`：账号密码登录，成功后设置 HttpOnly Cookie
- `GET /api/auth/me`：获取当前用户
- `POST /api/auth/logout`：删除登录会话

密码使用 Node.js `crypto.scrypt` 哈希；数据库不保存明文密码。

## 聊天记录

- `GET /api/chat/history`：读取当前用户的聊天记录
- `DELETE /api/chat/history`：清空当前用户聊天记录并恢复初始化问候
- `POST /api/chat/stream`：发送消息，SSE 流式返回 AI 回复

聊天接口必须携带有效登录 Cookie。对话上下文按 `user_id` 从 MySQL 读取，不同用户的数据互相隔离。

SSE 事件：

- `meta`：模型、人设版本
- `delta`：增量文本
- `done`：完整回复、消息 ID、token 用量
- `error`：可展示的错误信息

## 千问 API

配置集中在 `.env`、`server/config.js` 和 `server/persona.js`：

- `QWEN_API_KEY`
- `QWEN_BASE_URL`
- `QWEN_MODEL`
- 温度、Top P、最大输出长度、超时、历史长度、限流

API Key 只存在服务端，不会发送到浏览器；前端只调用本项目后端。

## 已实现

- 数据库账号密码登录，密码哈希存储
- HttpOnly 会话 Cookie
- 每个用户独立的聊天记录
- 甄嬛角色 AI 对话，SSE 流式输出
- 聊天记录持久化、重新登录后恢复
- 聊天区域鼠标右键菜单：清理聊天记录
- 清空聊天记录
- 联系人页、移动端适配
- 静态文件白名单，不暴露 `.env`、`server/`、`training/` 或训练数据
- 登录限流、聊天限流、消息长度限制

## 文件结构

```text
.
├── index.html
├── styles.css
├── app.js
├── server.js                       # Web 服务 + API 路由
├── server/
│   ├── config.js                   # 模型、数据库、会话、限流配置
│   ├── persona.js                  # 甄嬛人设
│   ├── qwen.js                     # 千问 API 适配器
│   ├── db.js                       # MySQL 连接池
│   ├── auth.js                     # 登录会话
│   ├── passwords.js                # scrypt 哈希与验证
│   ├── chat-store.js               # 会话与消息持久化
│   ├── create-user.js              # 新增用户命令
│   ├── db-setup.js                 # 数据库初始化命令
│   └── schema.sql                  # 表结构
├── .env                            # 本地私密配置，已被 Git 忽略
├── .env.example
├── assets/
│   └── zhenhuan-avatar.jpg
├── huanhuan/                       # 原始训练数据，不通过 HTTP 暴露
├── training/                       # 去重后的 JSONL 与统计报告
└── screenshots/
```

## 训练数据

训练数据已完成整理，详见 [training/README.md](training/README.md)：

- 原始 JSON + JSONL 共 7458 条
- 去重后 3617 条
- 训练集 2894 条、验证集 362 条、测试集 361 条
- 按提问分组切分，切分间提问泄漏为 0

当前项目只完成推理接入，尚未调用微调 API 训练模型。

## 安全提示

- 请勿把 API Key、MySQL 管理员密码发到聊天、截图或前端代码中。
- 已经公开的千问 Key 和 MySQL 管理员密码应立即更换。
- `.env` 已被 `.gitignore` 忽略，不要强制提交。
- 演示账号 `root / 123456` 和登录页的自动填入功能仅用于本地演示，正式使用时请删除或修改。
- 生产环境建议配置 HTTPS、`COOKIE_SECURE=true`、更严格的 CORS 和反向代理限流；本地 MySQL 连接使用了 `allowPublicKeyRetrieval`，生产环境应改用 TLS。
