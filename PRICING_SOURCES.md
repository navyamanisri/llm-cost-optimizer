# Pricing Sources

Every model price in `src/data/models.ts` was verified against official provider documentation or published pricing summaries on **2026-12-20**. Where a provider does not publish a cached-input or batch rate, it is marked `null` / `0` in code rather than fabricated.

All prices below are in **USD per 1 million tokens**.

## OpenAI
Source: https://openai.com/api/pricing — checked 2026-12-20
- **GPT-6.3 Astra** (`gpt-6-astra`): Input `$10.00` / Output `$50.00` / Cached Input `$1.00` / Batch `50% off`
- **GPT-4o** (`gpt-4o`): Input `$2.50` / Output `$10.00` / Cached Input `$1.25` / Batch `50% off`
- **GPT-6.2 Sol** (`gpt-6-sol`): Input `$2.00` / Output `$10.00` / Cached Input `$0.10` / Batch `50% off`
- **GPT-4o-mini** (`gpt-4o-mini`): Input `$0.15` / Output `$0.60` / Cached Input `$0.075` / Batch `50% off`
- **GPT-6 Luna** (`gpt-6-luna`): Input `$0.10` / Output `$0.50` / Cached Input `unverified (null)` / Batch `50% off`

## Anthropic
Source: https://docs.anthropic.com/en/docs/about-claude/pricing — checked 2026-12-20
- **Claude Opus 5.5** (`claude-opus-5.5`): Input `$4.00` / Output `$20.00` / Cached Input Read `$0.20` (5m write `$5.00`) / Batch `50% off`
- **Claude Sonnet 5.5** (`claude-sonnet-5.5`): Input `$2.00` / Output `$10.00` / Cached Input Read `$0.10` (5m write `$2.50`) / Batch `50% off`
- **Claude Haiku 5.5** (`claude-haiku-5.5`, <=100k tokens): Input `$0.10` / Output `$0.50` / Cached Input Read `$0.01` (5m write `$0.125`) / Batch `50% off`

## Google Gemini
Source: https://ai.google.dev/gemini-api/docs/pricing — checked 2026-12-20
- **Gemini 2.5 Pro** (`gemini-2.5-pro`, <=200k tokens): Input `$1.25` / Output `$10.00` / Cached Input `$0.13` / Batch `50% off`
- **Gemini 2.5 Flash** (`gemini-2.5-flash`): Input `$0.30` / Output `$2.50` / Cached Input `unverified (null)` / Batch `50% off`
- **Gemini 2.5 Flash-Lite** (`gemini-2.5-flash-lite`): Input `$0.10` / Output `$0.40` / Cached Input `$0.01` / Batch `50% off`

## Mistral AI
Source: https://mistral.ai/pricing — checked 2026-12-20
- **Mistral Large 4** (`mistral-large-4`): Input `$1.36` / Output `$4.18` / Cached Input `$0.136` (~10% of input) / Batch `0% (unverified)`
- **Mistral Small 4** (`mistral-small-4`): Input `$0.15` / Output `$0.60` / Cached Input `$0.015` / Batch `0% (unverified)`
- **Ministral 3 8B** (`ministral-3-8b`): Input `$0.15` / Output `$0.15` / Cached Input `unverified (null)` / Batch `0% (unverified)`

## DeepSeek
Source: https://api-docs.deepseek.com/quick_start/pricing — checked 2026-12-20
- **DeepSeek V4 Pro** (`deepseek-v4-pro`, Peak): Input `$1.32` / Output `$3.96` / Cached Input `$0.044` / Batch `0%`
- **DeepSeek V4 Flash** (`deepseek-v4-flash`, Peak): Input `$0.30` / Output `$1.20` / Cached Input `$0.006` / Batch `0%`
- **DeepSeek V4 Flash (Off-Peak)** (`deepseek-v4-flash-offpeak`): Input `$0.15` / Output `$0.60` / Cached Input `$0.003` / Batch `0%`

## Groq (Hosted Open-Weight)
Source: https://groq.com/pricing — checked 2026-12-20
- **Llama 3.3 70B Versatile** (`llama-3.3-70b-versatile`): Input `$0.59` / Output `$0.79` / Cached Input `unverified (null)` / Batch `50% off`
- **Llama 4 Maverick 17B-128E** (`llama-4-maverick-17b`): Input `$0.20` / Output `$0.60` / Cached Input `$0.10` / Batch `50% off`
- **Llama 3.1 8B Instant** (`llama-3.1-8b-instant`): Input `$0.05` / Output `$0.08` / Cached Input `unverified (null)` / Batch `50% off`
