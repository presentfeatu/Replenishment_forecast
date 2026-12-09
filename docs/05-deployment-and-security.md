# 05 · 仅本机运行规范、API Key 安全与部署指引

> 对应文件：`package.json`、`.env.example`、`.env.local`

## 1. 禁止局域网内人员访问（仅本机回环监听）

为了确保本地开发与调试期间**不向局域网内其他人员暴露服务**，`package.json` 已强制绑定回环地址 `127.0.0.1`：

```json
"scripts": {
  "dev": "next dev --turbopack -H 127.0.0.1 -p 3000",
  "start": "next start -H 127.0.0.1 -p 3000"
}
```

- 仅本机浏览器可通过 `http://127.0.0.1:3000` 或 `http://localhost:3000` 访问。
- 局域网内的其他主机无法通过本机局域网 IP 访问该端口。
- **严禁**将 `-H 127.0.0.1` 改为 `-H 0.0.0.0`。

## 2. 通用大模型 API（OpenAI / Anthropic 协议）安全规范

系统内置统一协议层（`src/lib/llmClient.ts`），同时支持 **OpenAI 兼容协议**（`/v1/chat/completions`、`Authorization: Bearer`）与 **Anthropic 协议**（`/v1/messages`、`x-api-key` + `anthropic-version`），用户可自由填写任意官方或中转站 Base URL、API Key 与 Model ID：

1. **服务端环境变量（推荐）**：在项目根目录的 `.env.local`（已被 `.gitignore` 忽略）中填入：
   ```bash
   LLM_PROTOCOL=openai   # 可选 openai 或 anthropic
   LLM_BASE_URL=https://platform.shuyanai.com/v1
   LLM_API_KEY=sk-your-api-key
   LLM_MODEL=deepseek-v4.1-flash
   ```
2. **浏览器本地配置**：点击左侧任务栏 **「配置 API (OpenAI/Anthropic)」**，自由切换协议并填写 Base URL、Key 与模型名。配置仅存于当前浏览器 `localStorage`，请求时通过请求头 `x-llm-key` 转发至用户指定的目标 URL，后端不打印、不落盘。

## 3. 自动化测试与构建验收

```bash
# 运行银豹预测引擎与副驾驶单元测试
npm test

# 执行 TypeScript 检查与生产构建
npm run build

# 仅在本机启动开发或生产服务
npm run dev
# 或
npm run start
```

## 4. 赛事提交：公网免登录链接部署（可选）

当需要对外提交赛事公网体验链接时，由于本项目后端已全面无状态化且客户端采用浏览器会话隔离，可直接推送到 GitHub 并导入 **Vercel**，在 Vercel 项目环境变量中填入 `DEEPSEEK_API_KEY` 即可一键获得免登录公网访问链接。
