# Model Quality Tiers by Task Type

In `src/data/models.ts`, every model is assigned a task-specific capability rank (`1 = Economy / Basic`, `2 = Mid-tier / Good Enough`, `3 = Frontier`) across six task types. A model is only eligible as a downgrade recommendation (or smart routing target) if its rank for the selected task meets or exceeds the user's quality requirement (`must_stay_frontier = 3`, `good_enough = 2`, `cheapest_that_works = 1`).

## Primary Benchmark & Official Sources

- **Artificial Analysis Intelligence Index:** https://artificialanalysis.ai/ — composite evaluation across knowledge, coding, reasoning, and speed/cost efficiency.
- **OpenAI:** https://developers.openai.com/api/docs/models
- **Anthropic:** https://platform.claude.com/docs/en/models/overview
- **Google Gemini:** https://ai.google.dev/gemini-api/docs/models
- **Mistral AI:** https://docs.mistral.ai/inference/models
- **Groq:** https://console.groq.com/docs/models

## Task-Specific Tier Matrix

| Model | Chat | Classification | Summarisation | Code | RAG / Q&A | Agentic |
| :--- | :---: | :---: | :---: | :---: | :---: | :---: |
| GPT-6.3 Astra (`gpt-6.3-astra`) | 3 | 3 | 3 | 3 | 3 | 3 |
| GPT-4o (`gpt-4o`) | 3 | 3 | 3 | 2 | 3 | 2 |
| GPT-6.2 Sol (`gpt-6.2-sol`) | 3 | 3 | 3 | 3 | 3 | 2 |
| GPT-4o-mini (`gpt-4o-mini`) | 2 | 2 | 2 | 1 | 2 | 1 |
| GPT-6 Luna (`gpt-6-luna`) | 2 | 2 | 2 | 1 | 2 | 1 |
| Claude Opus 5.5 (`claude-opus-5-5`) | 3 | 3 | 3 | 3 | 3 | 3 |
| Claude Sonnet 5.5 (`claude-sonnet-5-5`) | 3 | 3 | 3 | 3 | 3 | 2 |
| Claude Haiku 5.5 (`claude-haiku-5-5`) | 2 | 2 | 2 | 2 | 2 | 1 |
| Gemini 2.5 Pro (`gemini-2.5-pro`) | 3 | 3 | 3 | 3 | 3 | 3 |
| Gemini 3.5 Flash-Lite (`gemini-3.5-flash-lite`) | 2 | 3 | 3 | 2 | 3 | 2 |
| Gemini 2.5 Flash-Lite (`gemini-2.5-flash-lite`) | 1 | 2 | 2 | 1 | 2 | 1 |
| Mistral Large 4 (`mistral-large-4`) | 3 | 3 | 3 | 2 | 3 | 2 |
| Mistral Small 4 (`mistral-small-4`) | 2 | 2 | 2 | 2 | 2 | 1 |
| Ministral 3 8B (`ministral-3-8b`) | 1 | 2 | 1 | 1 | 1 | 1 |
| DeepSeek V4 Pro (`deepseek-v4-pro`) | 3 | 3 | 3 | 3 | 3 | 2 |
| DeepSeek V4.1 Flash (`deepseek-flash`) | 2 | 2 | 2 | 2 | 2 | 1 |
| Qwen 3.8 27B (`qwen/qwen3.8-27b`) | 3 | 3 | 3 | 2 | 3 | 2 |
| OpenAI GPT-OSS 120B (`openai/gpt-oss-120b`) | 2 | 3 | 3 | 2 | 2 | 2 |
| OpenAI GPT-OSS 20B (`openai/gpt-oss-20b`) | 1 | 2 | 2 | 1 | 1 | 1 |

## Engineering Judgment Notes

1. **Agentic / Multi-step Tasks:** Multi-step tool use compounds error rates across turns. Only flagship reasoning models (`GPT-6.3 Astra`, `Claude Opus 5.5`, `Gemini 2.5 Pro`) receive Rank 3 for `agentic`, preventing aggressive downgrades that break tool-calling loops.
2. **Classification & Summarisation:** Mid-tier and fast open-weight models (`Gemini 3.5 Flash-Lite`, `OpenAI GPT-OSS 120B`) perform strongly on structured extraction and summarisation, earning Rank 3 for `classification` and `summarisation` while remaining Rank 2 for open-ended `chat` or `code`.
3. **Code Generation:** `Claude Sonnet 5.5`, `GPT-6.2 Sol`, and `DeepSeek V4 Pro` earn Rank 3 for coding workloads, while `GPT-4o` and `Mistral Large 4` are placed at Rank 2 relative to newer coding flagships.
