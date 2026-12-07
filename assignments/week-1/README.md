# Week 1 · AI Engineering APIs

Run the six endpoints from the same local server. [Setup](../../README.md) · [Architecture and implementation plan](ARCHITECTURE.md) · [Course briefs](https://github.com/mrinal1224/L-D_AI-Batch-2028-B/tree/master/assignments/week-1)

## Endpoints

Each endpoint accepts JSON and responds with a single non-empty `response` string on HTTP 200. Invalid input returns HTTP 400 with field details when available. A failed AI call or empty answer returns HTTP 502. Missing search evidence is reported in the answer. Agent tool execution appears in the server log.

| Assignment | Endpoint | Input | Implementation |
| --- | --- | --- | --- |
| 01 Customer support | `POST /support/reply` | `customerName`, `complaint`, `tone` | [Native Gemini SDK](01-customer-support/index.ts) |
| 02 Interview evaluator | `POST /interview/evaluate` | `topic`, `difficulty`, `question`, `candidateAnswer`, optional `referenceAnswer` | [LangChain Gemini invocation](02-interview-evaluator/index.ts) |
| 03 Career research | `POST /career/analyze` | `targetRole`, `currentSkills` string array, `experienceLevel`, `location`, optional `weeksAvailable` | [LangChain agent with Tavily](03-career-research/index.ts) |
| 04 University helpdesk | `POST /helpdesk/chat` | `prompt` | [Policy tool and agent](04-university-helpdesk/index.ts) |
| 05 Expense assistant | `POST /expenses/chat` | `prompt` | [Four expense tools and agent](05-expense-assistant/index.ts) |
| 06 Shopping advisor | `POST /shopping/chat` | `prompt` | [Catalogue, stock, bundle and search tools](06-shopping-advisor/index.ts) |

Allowed tones are `professional`, `friendly` and `apologetic`. Career research accepts an empty skills array. Its default roadmap is four weeks and `weeksAvailable` accepts integers from 1 to 12. University policies, expenses and store records use fictional course data. External search findings reflect the retrieved excerpts, whose listing prices and availability can change.

## Requests

Set the server URL once in PowerShell and run any example. For more cases, see the test inputs and captured responses below.

```powershell
$api = 'http://127.0.0.1:3000'
Invoke-RestMethod -Method Post "$api/support/reply" -ContentType 'application/json' -Body (@{
    customerName = 'Synthetic Customer'
    complaint = 'My package arrived damaged.'
    tone = 'professional'
} | ConvertTo-Json)
```

| Route | Example JSON body |
| --- | --- |
| `/interview/evaluate` | `{"topic":"JavaScript","difficulty":"beginner","question":"What is a closure?","candidateAnswer":"A function that retains access to its lexical environment."}` |
| `/career/analyze` | `{"targetRole":"Backend Developer","currentSkills":["Node.js"],"experienceLevel":"Fresher","location":"India"}` |
| `/helpdesk/chat` | `{"prompt":"When do exams start and when are fees due?"}` |
| `/expenses/chat` | `{"prompt":"Can I spend another INR 8,000?"}` |
| `/shopping/chat` | `{"prompt":"Recommend an in-stock laptop for INR 60,000 with at least 16GB RAM."}` |

## Acceptance evidence

The offline suite exercises all six real HTTP routes. It supplies scripted model responses and search results. LangChain dispatches the requested tools through the normal agent runtime. The TypeScript tool implementations then look up facts, enforce limits and calculate outcomes. Use the live suite to assess Gemini's answer quality and tool selection and Tavily's retrieved evidence.

| Assignment | Test cases | Offline screenshot | Tool execution |
| --- | --- | --- | --- |
| Customer support | [10 scenarios](../../tests/scenarios/01-support.mjs) | [Responses](evidence/offline/01-support.png) | |
| Interview evaluator | [7 scenarios](../../tests/scenarios/02-interview.mjs) | [Responses](evidence/offline/02-interview.png) | |
| Career research | [7 scenarios](../../tests/scenarios/03-career.mjs) | [Responses](evidence/offline/03-career.png) | [Search trace](evidence/offline/03-career.jsonl) |
| University helpdesk | [7 scenarios](../../tests/scenarios/04-helpdesk.mjs) | [Responses](evidence/offline/04-helpdesk.png) | [Lookup trace](evidence/offline/04-helpdesk.jsonl) |
| Expense assistant | [9 scenarios](../../tests/scenarios/05-expenses.mjs) | [Responses](evidence/offline/05-expenses.png) | [Expense trace](evidence/offline/05-expenses.jsonl) |
| Shopping advisor | [9 scenarios](../../tests/scenarios/06-shopping.mjs) | [Responses](evidence/offline/06-shopping.png) | [Catalogue and search trace](evidence/offline/06-shopping.jsonl) |

## Live evidence

Gemini 3.5 Flash-Lite and Tavily passed 46 live acceptance cases across the initial run and targeted reruns. The snapshots contain HTTP requests and responses with tool execution logs for the agents.

| Assignment | Live cases | Screenshot and trace |
| --- | ---: | --- |
| Customer support | 8 | [Responses](evidence/verified-live/01-support.png) |
| Interview evaluator | 7 | [Responses](evidence/verified-live/02-interview.png) |
| Career research | 6 | [Responses](evidence/verified-live/03-career.png) ? [Search trace](evidence/verified-live/03-career.jsonl) |
| University helpdesk | 7 | [Responses](evidence/verified-live/04-helpdesk.png) ? [Policy trace](evidence/verified-live/04-helpdesk.jsonl) |
| Expense assistant | 9 | [Responses](evidence/verified-live/05-expenses.png) ? [Expense trace](evidence/verified-live/05-expenses.jsonl) |
| Shopping advisor | 9 | [Responses](evidence/verified-live/06-shopping.png) ? [Catalogue and search trace](evidence/verified-live/06-shopping.jsonl) |

Run `npm run evidence:live` to generate fresh captures locally. Add `-- --resume` to retry failed cases and keep successful captures.

## API usage

The server reuses one Gemini SDK client, one LangChain Gemini model and one Tavily client per process. `GEMINI_MIN_INTERVAL_MS` spaces model calls across all six endpoints. A 429 response starts a 60-second cooldown. The Gemini client retries one transient 503 or 504 through the same queue. Requests have bounded time and tool budgets. Search caches up to 80 normalized queries in memory for 10 minutes and uses basic search with at most two requests per agent run. Career research searches the past year and shopping comparisons search the past month. Check your project quota in AI Studio and adjust the interval if needed. [Gemini quota documentation](https://ai.google.dev/gemini-api/docs/rate-limits) · [Tavily API credits](https://docs.tavily.com/documentation/api-credits)
