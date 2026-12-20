import { GoogleGenAI, Type } from '@google/genai';
import { MODELS, getModelById } from '@/data/models';
import { WorkloadLine } from '@/lib/types';
import { AIWorkloadResponseSchema } from '@/lib/validation/schemas';

export const GEMINI_INTAKE_MODEL = 'gemini-3.5-flash-lite';

export const INTAKE_SYSTEM_PROMPT = `You are a structured workload parser for an LLM Cost Optimizer.
Your ONLY job is to extract structured LLM workload lines from a user's plain-English description.
DO NOT calculate costs, savings, or recommend different models. Only extract what they currently run.

Available models (use exact provider and modelId):
${MODELS.map((m) => `- provider: "${m.provider}", modelId: "${m.id}" (${m.name}, ${m.tier})`).join('\n')}

Rules:
1. Map informal model references (e.g., "GPT-4", "GPT-4-class", "Sonnet", "Claude", "Gemini Pro", "Llama", "DeepSeek") to the closest matching modelId from the list above.
2. If the user does not specify token counts, repeated-prefix %, batch eligibility %, or quality requirement, infer reasonable engineering defaults and include the field names you inferred in "inferredFields" (e.g. ["avgInputTokens", "avgOutputTokens", "repeatedPrefixPct", "batchEligiblePct", "qualityRequirement"]).
3. Valid taskType values: "chat", "classification", "summarisation", "code", "rag", "agentic".
4. Valid qualityRequirement values: "must_stay_frontier", "good_enough", "cheapest_that_works".
5. Return ONLY valid JSON matching the schema.`;

const INTAKE_RESPONSE_SCHEMA = {
  type: Type.OBJECT,
  properties: {
    workloads: {
      type: Type.ARRAY,
      items: {
        type: Type.OBJECT,
        properties: {
          label: { type: Type.STRING },
          provider: {
            type: Type.STRING,
            enum: ['openai', 'anthropic', 'google', 'mistral', 'deepseek', 'groq'],
          },
          modelId: { type: Type.STRING },
          monthlyRequests: { type: Type.INTEGER },
          avgInputTokens: { type: Type.INTEGER },
          avgOutputTokens: { type: Type.INTEGER },
          taskType: {
            type: Type.STRING,
            enum: ['chat', 'classification', 'summarisation', 'code', 'rag', 'agentic'],
          },
          qualityRequirement: {
            type: Type.STRING,
            enum: ['must_stay_frontier', 'good_enough', 'cheapest_that_works'],
          },
          repeatedPrefixPct: { type: Type.NUMBER },
          batchEligiblePct: { type: Type.NUMBER },
          inferredFields: {
            type: Type.ARRAY,
            items: { type: Type.STRING },
          },
        },
        required: [
          'label',
          'provider',
          'modelId',
          'monthlyRequests',
          'avgInputTokens',
          'avgOutputTokens',
          'taskType',
          'qualityRequirement',
          'repeatedPrefixPct',
          'batchEligiblePct',
          'inferredFields',
        ],
      },
    },
  },
  required: ['workloads'],
};

export type IntakeDiagnosticCategory =
  | 'missing_key'
  | 'auth_error'
  | 'model_not_found'
  | 'quota_exceeded'
  | 'timeout'
  | 'empty_response'
  | 'invalid_json'
  | 'schema_mismatch'
  | 'api_error';

export interface ParseResult {
  ok: boolean;
  workloads?: WorkloadLine[];
  error?: string;
  diagnosticCategory?: IntakeDiagnosticCategory;
  diagnosticDetail?: string;
  usage?: { inputTokens: number; outputTokens: number };
}

function classifyGeminiError(err: unknown): {
  category: IntakeDiagnosticCategory;
  userMessage: string;
  detail: string;
} {
  if (!(err instanceof Error)) {
    return {
      category: 'api_error',
      userMessage:
        'AI intake encountered an unexpected error. Switched to manual workload form.',
      detail: 'Non-Error thrown by Gemini SDK',
    };
  }

  const msg = err.message || '';
  const status = (err as { status?: number }).status;

  if (err.name === 'AbortError' || msg.toLowerCase().includes('aborted')) {
    return {
      category: 'timeout',
      userMessage:
        'AI intake timed out after 12 seconds. Switched to manual workload form.',
      detail: 'AbortError after 12000ms timeout',
    };
  }

  if (status === 401 || status === 403 || msg.includes('API_KEY_INVALID')) {
    return {
      category: 'auth_error',
      userMessage:
        'AI intake authentication failed. Check GEMINI_API_KEY configuration or use the manual form.',
      detail: `HTTP ${status ?? '401/403'} authentication/permission error`,
    };
  }

  if (status === 404 || msg.includes('NOT_FOUND')) {
    return {
      category: 'model_not_found',
      userMessage:
        'Configured Gemini model is unavailable. Switched to manual workload form.',
      detail: `HTTP 404 model not found (${GEMINI_INTAKE_MODEL})`,
    };
  }

  if (status === 429 || msg.includes('RESOURCE_EXHAUSTED') || msg.includes('quota')) {
    return {
      category: 'quota_exceeded',
      userMessage:
        'Gemini API quota or rate limit reached. Switched to manual workload form.',
      detail: `HTTP ${status ?? 429} quota/rate limit exceeded`,
    };
  }

  return {
    category: 'api_error',
    userMessage:
      'AI intake service is temporarily unavailable. Switched to manual workload form.',
    detail: `HTTP ${status ?? 'unknown'} (${err.name})`,
  };
}

export function validateAndNormalizeAiOutput(rawJson: string): ParseResult {
  let parsed: unknown;
  try {
    parsed = JSON.parse(rawJson);
  } catch {
    return {
      ok: false,
      error: 'AI returned malformed JSON. Switched to manual form.',
      diagnosticCategory: 'invalid_json',
      diagnosticDetail: 'JSON.parse failed on model output',
    };
  }

  const validated = AIWorkloadResponseSchema.safeParse(parsed);
  if (!validated.success) {
    return {
      ok: false,
      error:
        'AI output did not match the expected workload schema. Switched to manual form.',
      diagnosticCategory: 'schema_mismatch',
      diagnosticDetail: validated.error.issues
        .slice(0, 3)
        .map((i) => `${i.path.join('.')}: ${i.message}`)
        .join('; '),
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
        monthlyRequests: Math.max(1, Math.round(item.monthlyRequests)),
        avgInputTokens: Math.max(1, Math.round(item.avgInputTokens)),
        avgOutputTokens: Math.max(1, Math.round(item.avgOutputTokens)),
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
  const apiKey = process.env.GEMINI_API_KEY?.trim();
  if (!apiKey) {
    return {
      ok: false,
      error:
        'AI intake is not configured (missing GEMINI_API_KEY). Please use the manual workload form below.',
      diagnosticCategory: 'missing_key',
      diagnosticDetail: 'process.env.GEMINI_API_KEY is empty or undefined',
    };
  }

  const ai = new GoogleGenAI({ apiKey });

  try {
    const controller = new AbortController();
    const timeoutId = setTimeout(() => controller.abort(), 12000);

    const response = await ai.models.generateContent({
      model: GEMINI_INTAKE_MODEL,
      contents: `User workload description:\n"""\n${description}\n"""`,
      config: {
        systemInstruction: INTAKE_SYSTEM_PROMPT,
        responseMimeType: 'application/json',
        responseJsonSchema: INTAKE_RESPONSE_SCHEMA,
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
        diagnosticCategory: 'empty_response',
        diagnosticDetail: 'response.text was empty',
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
    const classified = classifyGeminiError(err);
    return {
      ok: false,
      error: classified.userMessage,
      diagnosticCategory: classified.category,
      diagnosticDetail: classified.detail,
    };
  }
}
