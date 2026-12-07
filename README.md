# SST AI Engineering

This repository contains the AI Engineering coursework for Scaler School of Technology.

| Week | Work |
| --- | --- |
| [Week 1](assignments/week-1/README.md) | Six TypeScript and Express APIs covering the Gemini SDK, LangChain, search and custom tools |

## Run locally

Use Node.js 22 or later. Install dependencies, then create `.env` from the example.

```powershell
npm ci
Copy-Item .env.example .env
```

Set `GEMINI_API_KEY` for all six live endpoints. Set `TAVILY_API_KEY` for career research and external shopping comparisons. The default model is `gemini-3.5-flash-lite` and the default port is `3000`. Configure both in `.env`. [Gemini API keys](https://ai.google.dev/gemini-api/docs/api-key) · [Tavily dashboard](https://app.tavily.com/)

```sh
npm run build
npm start
```

The server listens at `http://127.0.0.1:3000`. Open `GET /health` to check that it is running. [Endpoint examples, acceptance cases and screenshots](assignments/week-1/README.md)

## Verify

```sh
npm test
npx playwright install chromium
npm run evidence
npm run evidence:live
```

`npm test` and `npm run evidence` use controlled provider fixtures. The evidence command captures actual HTTP requests, responses and tool execution from the test server. `npm run evidence:live` uses both configured provider keys. You can scope it to a single assignment with `npm run evidence:live -- --only=03-career`.
