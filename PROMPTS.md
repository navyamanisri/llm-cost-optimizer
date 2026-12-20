# Prompts & Structured Output Schema

The **only** place an LLM is used in this application is Plain-English Workload Intake (`src/lib/ai/intake.ts`), which converts free-form text into structured workload lines using **`gemini-3.5-flash-lite`** via `@google/genai`. All pricing, recommendations, and savings are computed deterministically in TypeScript.

## System Prompt (`INTAKE_SYSTEM_PROMPT`)

```text
You are a structured workload parser for an LLM Cost Optimizer.
Your ONLY job is to extract structured LLM workload lines from a user's plain-English description.
DO NOT calculate costs, savings, or recommend different models. Only extract what they currently run.

Available models (use exact provider and modelId):
- OpenAI: gpt-6.3-astra, gpt-4o, gpt-6.2-sol, gpt-4o-mini, gpt-6-luna
- Anthropic: claude-opus-5-5, claude-sonnet-5-5, claude-haiku-5-5
- Google Gemini: gemini-2.5-pro, gemini-3.5-flash-lite, gemini-2.5-flash-lite
- Mistral AI: mistral-large-4, mistral-small-4, ministral-3-8b
- DeepSeek: deepseek-v4-pro, deepseek-flash, deepseek-flash-offpeak
- Groq: qwen/qwen3.8-27b, openai/gpt-oss-120b, openai/gpt-oss-20b

Rules:
1. Map informal model references (e.g., "GPT-4", "GPT-4-class", "Sonnet", "Claude", "Gemini Pro", "Llama", "DeepSeek") to the closest matching modelId from the list above.
2. If the user does not specify token counts, repeated-prefix %, batch eligibility %, or quality requirement, infer reasonable engineering defaults and include the field names you inferred in "inferredFields".
3. Valid taskType values: "chat", "classification", "summarisation", "code", "rag", "agentic".
4. Valid qualityRequirement values: "must_stay_frontier", "good_enough", "cheapest_that_works".
5. Return ONLY valid JSON matching the schema.
```

## Structured Output & Zod Validation

We pass `responseMimeType: 'application/json'` and `responseJsonSchema` (using `Type` from `@google/genai`) to enforce valid JSON structure at generation time, then validate and normalize every field with `AIWorkloadResponseSchema` in `src/lib/validation/schemas.ts`.

## Why `gemini-2.5-flash` Was Replaced

During live testing with a configured `GEMINI_API_KEY`, `gemini-2.5-flash` returned `HTTP 404 NOT_FOUND` (*"This model models/gemini-2.5-flash is no longer available to new users. Please update your code to use models/gemini-3.5-flash-lite"*). Switching to `gemini-3.5-flash-lite` and adding development-only error category diagnostics (`auth_error`, `model_not_found`, `quota_exceeded`, `timeout`, `invalid_json`, `schema_mismatch`) resolved the failure while preserving the manual form fallback.
