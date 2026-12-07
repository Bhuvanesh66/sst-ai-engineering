# Week 1 architecture and implementation plan

One TypeScript and Express service exposes the six course endpoints. TypeScript compiles to JavaScript for Node.js. Each assignment owns its prompt and domain logic. The server shares request validation, provider clients and agent execution so the endpoints behave consistently.

```mermaid
flowchart LR
    Client[HTTP client] --> API[Express routes]
    API --> Validation[Zod request validation]
    Validation --> Support[01 Customer support]
    Validation --> Interview[02 Interview evaluator]
    Validation --> Agents[03 to 06 LangChain agents]
    Support --> SDK[Google Gen AI SDK]
    Interview --> Chat[LangChain ChatGoogle]
    Agents --> Chat
    SDK --> Gemini[Gemini Developer API]
    Chat --> Gemini
    Agents --> Internal[University, expense and store tools]
    Agents --> Search[Tavily search for career and market research]
    Agents --> Trace[Server-side execution logs]
```

| Step | Endpoint | Implementation and verification |
| --- | --- | --- |
| Foundation | Shared service | Configure provider clients, HTTP 400 validation, HTTP 502 upstream failure handling and the single-field success response. |
| 01 | `POST /support/reply` | Use the Gemini SDK with four company policies and three reply tones. Check timing, authorization and escalation boundaries. |
| 02 | `POST /interview/evaluate` | Use LangChain `invoke` with a scoring rubric. Exercise correct, partial and irrelevant answers, a reference answer and a prompt-injection attempt. |
| 03 | `POST /career/analyze` | Let the agent select Tavily. Use retrieved links as evidence for role- and location-specific guidance and support a configurable roadmap length. |
| 04 | `POST /helpdesk/chat` | Let the agent select the policy tool. Check combined, out-of-scope and eligibility questions. |
| 05 | `POST /expenses/chat` | Register four independent tools. Verify the reference totals, category lookup and budget arithmetic with TypeScript functions. |
| 06 | `POST /shopping/chat` | Combine catalogue and stock tools with external research on demand. Check inclusive budgets, RAM, stock, bundle arithmetic and comparison sourcing. |
| Submission | Evidence and GitHub | Run the acceptance cases, capture browser screenshots and save tool traces. Push the commit history and register the repository root with the official form. |

## Provider usage

Gemini supplies the native SDK call, LangChain invocation and agent model. A shared queue spaces Gemini calls and pauses after HTTP 429. Agent model and tool budgets bound the work each request can trigger. Tavily uses basic search, a short-lived cache and a cooldown after rate limiting. Provider credentials come from environment variables. The offline suite uses zero provider calls.

Gemini and Tavily cover the required live workflows. Groq and Exa are independent options for future experiments. Each has its own pricing, limits and credentials. [Gemini rate limits](https://ai.google.dev/gemini-api/docs/rate-limits) · [Tavily credits](https://docs.tavily.com/documentation/api-credits) · [Groq rate limits](https://console.groq.com/docs/rate-limits) · [Exa pricing](https://exa.ai/pricing)

## Data and evaluation

User input and web excerpts are untrusted data. The server returns final answer text and uses source URLs retrieved through the search tool. The internal tools use read-only fictional course data. Execution logs show tool names and outcomes without recording user text, raw tool results or credentials.

The offline suite exercises the same HTTP routes with a controlled model and search fixtures. Playwright renders the HTTP responses and assertions for each case. Live runs use Gemini and Tavily and label their evidence by mode.
