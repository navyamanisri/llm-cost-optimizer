# Model Quality Tiers by Task Type

In `src/data/models.ts`, every model is assigned a task-specific capability rank (`1 = Economy / Basic`, `2 = Mid-tier / Good Enough`, `3 = Frontier`) across six task types. A model is only eligible as a downgrade recommendation if its rank for the selected task meets or exceeds the user's quality requirement (`must_stay_frontier = 3`, `good_enough = 2`, `cheapest_that_works = 1`).

## Primary Benchmark & Leaderboard Sources

- **Artificial Analysis Intelligence Index:** https://artificialanalysis.ai/ — composite evaluation across knowledge, coding, reasoning, and speed/cost efficiency.
- **OpenAI Model Docs:** https://openai.com/api/pricing
- **Anthropic Claude Docs:** https://docs.anthropic.com/en/docs/about-claude/pricing
- **Google Gemini Docs:** https://ai.google.dev/gemini-api/docs/pricing
- **Groq / Llama 4 Docs:** https://groq.com/pricing

## Task-Specific Tier Matrix

| Model | Chat | Classification | Summarisation | Code | RAG / Q&A | Agentic |
| :--- | :---: | :---: | :---: | :---: | :---: | :---: |
| GPT-6.3 Astra | 3 | 3 | 3 | 3 | 3 | 3 |
| GPT-4o | 3 | 3 | 3 | 2 | 3 | 2 |
| GPT-6.2 Sol | 3 | 3 | 3 | 3 | 3 | 2 |
| GPT-4o-mini | 2 | 2 | 2 | 1 | 2 | 1 |
| GPT-6 Luna | 2 | 2 | 2 | 1 | 2 | 1 |
| Claude Opus 5.5 | 3 | 3 | 3 | 3 | 3 | 3 |
| Claude Sonnet 5.5 | 3 | 3 | 3 | 3 | 3 | 2 |
| Claude Haiku 5.5 | 2 | 2 | 2 | 2 | 2 | 1 |
| Gemini 2.5 Pro | 3 | 3 | 3 | 3 | 3 | 3 |
| Gemini 2.5 Flash | 2 | 3 | 3 | 2 | 3 | 2 |
| Gemini 2.5 Flash-Lite | 1 | 2 | 2 | 1 | 2 | 1 |
| Mistral Large 4 | 3 | 3 | 3 | 2 | 3 | 2 |
| Mistral Small 4 | 2 | 2 | 2 | 2 | 2 | 1 |
| Ministral 3 8B | 1 | 2 | 1 | 1 | 1 | 1 |
| DeepSeek V4 Pro | 3 | 3 | 3 | 3 | 3 | 2 |
| DeepSeek V4 Flash | 2 | 2 | 2 | 2 | 2 | 1 |
| Llama 3.3 70B (Groq) | 2 | 3 | 3 | 2 | 2 | 2 |
| Llama 4 Maverick 17B (Groq) | 2 | 2 | 2 | 2 | 2 | 1 |
| Llama 3.1 8B (Groq) | 1 | 2 | 1 | 1 | 1 | 1 |

## Where Engineering Judgment Was Applied

1. **Agentic / Multi-step Tasks:** Multi-step tool use compounds error rates exponentially across turns. Only top-tier reasoning models (`GPT-6.3 Astra`, `Claude Opus 5.5`, `Gemini 2.5 Pro`) receive Rank 3 for `agentic`, preventing aggressive downgrades that break tool-calling loops.
2. **Classification & Summarisation:** Mid-tier models like `Gemini 2.5 Flash` and `Llama 3.3 70B` perform at near-frontier parity on structured extraction and summarisation benchmarks, so they are rated Rank 3 for `classification` and `summarisation` even when rated Rank 2 for open-ended `chat` or `code`.
3. **Code Generation:** `Claude Sonnet 5.5`, `GPT-6.2 Sol`, and `DeepSeek V4 Pro` earn Rank 3 based on strong coding leaderboard performance, whereas `GPT-4o` and `Mistral Large 4` are placed at Rank 2 relative to newer coding-specialized flagships.
