import { GoogleGenAI } from '@google/genai';
import { MODELS, getModelById } from '@/data/models';
import { WorkloadLine } from '@/lib/types';
import { AIWorkloadResponseSchema } from '@/lib/validation/schemas';

export const INTAKE_SYSTEM_PROMPT = `You are a structured workload parser for an LLM Cost Optimizer.
Your ONLY job is to extract structured LLM workload lines from a user's plain-English description.
DO NOT calculate costs, savings, or recommend different models. Only extract what they currently run.

Available models (use exact provider and modelId):
${MODELS.map((m) => `- provider: "${m.provider}", modelId: "${m.id}" (${m.name}, ${m.tier})`).join('\n')}

Rules:
1. Map informal model references (e.g., "GPT-4", "GPT-4-class", "Sonnet", "Claude", "Gemini Pro", "Llama 70B") to the closest matching modelId from the list above.
2. If the user does not specify token counts, repeated-prefix %, batch eligibility %, or quality requirement, infer reasonable engineering defaults and include the field names you inferred in "inferredFields" (e.g. ["avgInputTokens", "avgOutputTokens", "repeatedPrefixPct", "batchEligiblePct", "qualityRequirement"]).
3. Valid taskType values: "chat", "classification", "summarisation", "code", "rag", "agentic".
4. Valid qualityRequirement values: "must_stay_frontier", "good_enough", "cheapest_that_works".
5. Return ONLY valid JSON matching this exact structure:
{
  "workloads": [
    {
      "label": "short descriptive name",
      "provider": "openai",
      "modelId": "gpt-4o",
      "monthlyRequests": 40000,
      "avgInputTokens": 1200,
      "avgOutputTokens": 300,
      "taskType": "chat",
      "qualityRequirement": "good_enough",
      "repeatedPrefixPct": 40,
      "batchEligiblePct": 0,
      "inferredFields": ["avgInputTokens", "avgOutputTokens", "repeatedPrefixPct"]
    }
  ]
}`;

export interface ParseResult {
  ok: boolean;
  workloads?: WorkloadLine[];
  error?: string;
  usage?: { inputTokens: number; outputTokens: number };
}

export function validateAndNormalizeAiOutput(rawJson: string): ParseResult {
  let parsed: unknown;
  try {
    parsed = JSON.parse(rawJson);
  } catch {
    return {
      ok: false,
      error: 'AI returned malformed JSON. Switched to manual form.',
    };
  }

  const validated = AIWorkloadResponseSchema.safeParse(parsed);
  if (!validated.success) {
    return {
      ok: false,
      error:
        'AI output did not match the expected workload schema. Switched to manual form.',
    };
  }

  const normalized: WorkloadLine[] = validated.data.workloads.map(
    (item, idx) => {
      const matchedModel = getModelById(item.modelId);
      const fallbackModel =
        MODELS.find((m) => m.provider === item.provider) ?? MODELS[0];
      const finalModel = matchedModel ?? fallbackModel;
      const inferred = new Set(item.inferredFields ?? []);
      if (!matchedModel) {
        inferred.add('modelId');
      }

      return {
        id: `ai-${Date.now()}-${idx}`,
        label: item.label,
        provider: finalModel.provider,
        modelId: finalModel.id,
        monthlyRequests: Math.round(item.monthlyRequests),
        avgInputTokens: Math.round(item.avgInputTokens),
        avgOutputTokens: Math.round(item.avgOutputTokens),
        taskType: item.taskType,
        qualityRequirement: item.qualityRequirement,
        repeatedPrefixPct: Math.min(100, Math.max(0, item.repeatedPrefixPct)),
        batchEligiblePct: Math.min(100, Math.max(0, item.batchEligiblePct)),
        inferredFields: Array.from(inferred),
      };
    }
  );

  return { ok: true, workloads: normalized };
}

export async function parsePlainEnglishWorkload(
  description: string
): Promise<ParseResult> {
  const apiKey = process.env.GEMINI_API_KEY;
  if (!apiKey) {
    return {
      ok: false,
      error:
        'AI intake is not configured (missing GEMINI_API_KEY). Please use the manual workload form below.',
    };
  }

  const ai = new GoogleGenAI({ apiKey });

  try {
    const controller = new AbortController();
    const timeoutId = setTimeout(() => controller.abort(), 12000);

    const response = await ai.models.generateContent({
      model: 'gemini-2.5-flash',
      contents: `User workload description:\n"""\n${description}\n"""`,
      config: {
        systemInstruction: INTAKE_SYSTEM_PROMPT,
        responseMimeType: 'application/json',
        temperature: 0.1,
        maxOutputTokens: 1500,
        abortSignal: controller.signal,
      },
    });

    clearTimeout(timeoutId);

    const text = response.text;
    if (!text) {
      return {
        ok: false,
        error: 'AI returned an empty response. Please use the manual form.',
      };
    }

    const result = validateAndNormalizeAiOutput(text);
    const inputTokens = response.usageMetadata?.promptTokenCount ?? 600;
    const outputTokens = response.usageMetadata?.candidatesTokenCount ?? 300;

    return {
      ...result,
      usage: { inputTokens, outputTokens },
    };
  } catch (err) {
    const isAbort =
      err instanceof Error &&
      (err.name === 'AbortError' || err.message.includes('aborted'));
    return {
      ok: false,
      error: isAbort
        ? 'AI intake timed out after 12 seconds. Switched to manual workload form.'
        : 'AI intake service is temporarily unavailable. Switched to manual workload form.',
    };
  }
}
