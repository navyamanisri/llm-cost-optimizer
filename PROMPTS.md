# Prompts & Structured Output Schema

The **only** place an LLM is used in this application is Plain-English Workload Intake (`src/lib/ai/intake.ts`), which converts free-form text into structured workload lines. All pricing, recommendations, and savings are computed deterministically in TypeScript.

## System Prompt (`INTAKE_SYSTEM_PROMPT`)

```text
You are a structured workload parser for an LLM Cost Optimizer.
Your ONLY job is to extract structured LLM workload lines from a user's plain-English description.
DO NOT calculate costs, savings, or recommend different models. Only extract what they currently run.

Available models (use exact provider and modelId):
- provider: "openai", modelId: "gpt-6-astra" (GPT-6.3 Astra, flagship)
- provider: "openai", modelId: "gpt-4o" (GPT-4o, flagship)
- provider: "openai", modelId: "gpt-6-sol" (GPT-6.2 Sol, mid-tier)
- provider: "openai", modelId: "gpt-4o-mini" (GPT-4o-mini, smallest)
- provider: "openai", modelId: "gpt-6-luna" (GPT-6 Luna, smallest)
- provider: "anthropic", modelId: "claude-opus-5.5" (Claude Opus 5.5, flagship)
- provider: "anthropic", modelId: "claude-sonnet-5.5" (Claude Sonnet 5.5, mid-tier)
- provider: "anthropic", modelId: "claude-haiku-5.5" (Claude Haiku 5.5, smallest)
- provider: "google", modelId: "gemini-2.5-pro" (Gemini 2.5 Pro, flagship)
- provider: "google", modelId: "gemini-2.5-flash" (Gemini 2.5 Flash, mid-tier)
- provider: "google", modelId: "gemini-2.5-flash-lite" (Gemini 2.5 Flash-Lite, smallest)
- provider: "mistral", modelId: "mistral-large-4" (Mistral Large 4, flagship)
- provider: "mistral", modelId: "mistral-small-4" (Mistral Small 4, mid-tier)
- provider: "mistral", modelId: "ministral-3-8b" (Ministral 3 8B, smallest)
- provider: "deepseek", modelId: "deepseek-v4-pro" (DeepSeek V4 Pro, flagship)
- provider: "deepseek", modelId: "deepseek-v4-flash" (DeepSeek V4 Flash, mid-tier)
- provider: "deepseek", modelId: "deepseek-v4-flash-offpeak" (DeepSeek V4 Flash (Off-Peak), smallest)
- provider: "groq", modelId: "llama-3.3-70b-versatile" (Llama 3.3 70B Versatile, flagship)
- provider: "groq", modelId: "llama-4-maverick-17b" (Llama 4 Maverick 17B-128E, mid-tier)
- provider: "groq", modelId: "llama-3.1-8b-instant" (Llama 3.1 8B Instant, smallest)

Rules:
1. Map informal model references (e.g., "GPT-4", "GPT-4-class", "Sonnet", "Claude", "Gemini Pro", "Llama 70B") to the closest matching modelId from the list above.
2. If the user does not specify token counts, repeated-prefix %, batch eligibility %, or quality requirement, infer reasonable engineering defaults and include the field names you inferred in "inferredFields".
3. Valid taskType values: "chat", "classification", "summarisation", "code", "rag", "agentic".
4. Valid qualityRequirement values: "must_stay_frontier", "good_enough", "cheapest_that_works".
5. Return ONLY valid JSON matching the workloads array structure.
```

## Zod Output Validation Schema (`src/lib/validation/schemas.ts`)

```ts
export const AIExtractedLineSchema = z.object({
  label: z.string().min(1).max(120),
  provider: ProviderIdSchema,
  modelId: z.string().min(1),
  monthlyRequests: z.number().min(1).max(1_000_000_000),
  avgInputTokens: z.number().min(1).max(2_000_000),
  avgOutputTokens: z.number().min(1).max(500_000),
  taskType: TaskTypeSchema,
  qualityRequirement: QualityRequirementSchema,
  repeatedPrefixPct: z.number().min(0).max(100),
  batchEligiblePct: z.number().min(0).max(100),
  inferredFields: z.array(z.string()).default([]),
});

export const AIWorkloadResponseSchema = z.object({
  workloads: z.array(AIExtractedLineSchema).min(1).max(10),
});
```

## Reasoning & What Failed in Early Approaches

- **Explicit `DO NOT calculate costs` guard:** Early prompt drafts without this rule occasionally returned extra commentary or `estimatedMonthlyCost` keys when users asked "how much does this cost?". Adding the negative constraint plus `responseMimeType: 'application/json'` eliminated stray prose.
- **Allowing arbitrary `modelId` strings then normalizing in TypeScript:** Strict enum validation on `modelId` inside Zod caused full rejections when the model returned `"gpt-4"` instead of `"gpt-4o"`. Validating `provider` strictly and normalizing unknown `modelId` values to the provider's default model (while adding `"modelId"` to `inferredFields`) improved resilience without silent errors.
- **Low temperature (`0.1`) + 12s `AbortSignal`:** Prevents creative token-count drift and guarantees the UI falls back to the manual form quickly if the upstream API stalls.
