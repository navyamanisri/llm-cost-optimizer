# Pricing Sources

Every model price in `src/data/models.ts` was verified against official provider documentation on **2026-12-20**. Where a provider does not publish a cached-input or batch rate, it is marked `null` / `0` in code and excluded from calculations rather than fabricated.

All prices below are in **USD per 1 million tokens (MTok)**.

## OpenAI
Source: https://developers.openai.com/api/docs/pricing — checked 2026-12-20
- **GPT-6.3 Astra** (`gpt-6.3-astra`): Input `$8.00` / Output `$40.00` / Cached Input `$0.40` / Batch `50% off` (long-context multipliers >272K)
- **GPT-4o** (`gpt-4o`): Input `$2.50` / Output `$10.00` / Cached Input `$1.25` / Batch `50% off`
- **GPT-6.2 Sol** (`gpt-6.2-sol`): Input `$2.00` / Output `$10.00` / Cached Input `$0.10` / Batch `50% off`
- **GPT-4o-mini** (`gpt-4o-mini`): Input `$0.15` / Output `$0.60` / Cached Input `$0.075` / Batch `50% off`
- **GPT-6 Luna** (`gpt-6-luna`): Input `$0.10` / Output `$0.50` / Cached Read `$0.01` / 30-min Cache Write `$0.125` (min 1,024-token prefix) / Batch `50% off` (1.05M context; >272K uses `$0.20/$0.75`)

## Anthropic
Source: https://platform.claude.com/docs/en/about-claude/pricing — checked 2026-12-20
- **Claude Opus 5.5** (`claude-opus-5-5`): Input `$4.00` / Output `$20.00` / Cached Read `$0.20` / 5m Cache Write `$5.00` / Batch `50% off`
- **Claude Sonnet 5.5** (`claude-sonnet-5-5`): Input `$2.00` / Output `$10.00` / Cached Read `$0.10` / 5m Cache Write `$2.50` / Batch `50% off`
- **Claude Haiku 5.5** (`claude-haiku-5-5`, <=100K tokens): Input `$0.10` / Output `$0.50` / Cached Read `$0.01` / 5m Cache Write `$0.125` / Batch `50% off` (`$0.50/$2.50` >100K tokens)

## Google Gemini
Source: https://ai.google.dev/gemini-api/docs/pricing — checked 2026-12-20
- **Gemini 2.5 Pro** (`gemini-2.5-pro`, <=200K tokens): Input `$1.25` / Output `$10.00` / Cached Read `$0.13` / Batch `50% off`
- **Gemini 3.5 Flash-Lite** (`gemini-3.5-flash-lite`): Input `$0.30` / Output `$2.50` / Cached Read `unverified (null)` / Batch `50% off`
- **Gemini 2.5 Flash-Lite** (`gemini-2.5-flash-lite`): Input `$0.10` / Output `$0.40` / Cached Read `$0.01` / Batch `50% off`

## Mistral AI
Source: https://docs.mistral.ai/inference/pricing — checked 2026-12-20
- **Mistral Large 4** (`mistral-large-4`): Input `$0.70` / Output `$2.10` / Cached Input `$0.07` / Batch `0% (unverified)`
- **Mistral Small 4** (`mistral-small-4`): Input `$0.15` / Output `$0.60` / Cached Input `$0.015` / Batch `0% (unverified)`
- **Ministral 3 8B** (`ministral-3-8b`): Input `$0.15` / Output `$0.15` / Cached Input `unverified (null)` / Batch `0% (unverified)`

## DeepSeek
Source: https://api-docs.deepseek.com/quick_start/pricing — checked 2026-12-20
- **DeepSeek V4 Pro** (`deepseek-v4-pro`, Peak): Input `$1.32` / Output `$3.96` / Cached Hit `$0.044` / Batch `0%`
- **DeepSeek V4.1 Flash (Peak)** (`deepseek-flash`): Input `$0.30` / Output `$1.20` / Cached Hit `$0.006` / Batch `0%`
- **DeepSeek V4.1 Flash (Off-Peak)** (`deepseek-flash-offpeak`): Input `$0.15` / Output `$0.60` / Cached Hit `$0.003` / Batch `0%`

## Groq (Hosted Open-Weight)
Source: https://groq.com/pricing — checked 2026-12-20
- **Qwen 3.8 27B (Preview)** (`qwen/qwen3.8-27b`): Input `$0.80` / Output `$4.00` / Cached Input `unverified (null)` / Batch `50% off`
- **OpenAI GPT-OSS 120B** (`openai/gpt-oss-120b`): Input `$0.15` / Output `$0.60` / Cached Input `$0.075` / Batch `50% off`
- **OpenAI GPT-OSS 20B** (`openai/gpt-oss-20b`): Input `$0.075` / Output `$0.30` / Cached Input `$0.0375` / Batch `50% off`
