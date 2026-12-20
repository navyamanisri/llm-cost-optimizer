import { describe, expect, it } from 'vitest';
import { validateAndNormalizeAiOutput } from '@/lib/ai/intake';
import { IntakeRequestSchema, LeadCaptureSchema } from '@/lib/validation/schemas';

describe('AI Intake & Validation', () => {
  it('1. validates and normalizes well-formed AI JSON output with inferredFields preserved', () => {
    const validJson = JSON.stringify({
      workloads: [
        {
          label: 'Support Chatbot',
          provider: 'openai',
          modelId: 'gpt-4o',
          monthlyRequests: 40000,
          avgInputTokens: 1200,
          avgOutputTokens: 300,
          taskType: 'chat',
          qualityRequirement: 'good_enough',
          repeatedPrefixPct: 50,
          batchEligiblePct: 0,
          inferredFields: ['avgInputTokens', 'avgOutputTokens'],
        },
        {
          label: 'Nightly Ticket Tagger',
          provider: 'anthropic',
          modelId: 'claude-sonnet-5.5',
          monthlyRequests: 200000,
          avgInputTokens: 500,
          avgOutputTokens: 40,
          taskType: 'classification',
          qualityRequirement: 'cheapest_that_works',
          repeatedPrefixPct: 20,
          batchEligiblePct: 100,
          inferredFields: ['avgOutputTokens', 'batchEligiblePct'],
        },
      ],
    });

    const result = validateAndNormalizeAiOutput(validJson);
    expect(result.ok).toBe(true);
    expect(result.workloads).toHaveLength(2);
    expect(result.workloads![0].modelId).toBe('gpt-4o');
    expect(result.workloads![0].inferredFields).toContain('avgInputTokens');
    expect(result.workloads![1].batchEligiblePct).toBe(100);
  });

  it('2. rejects malformed JSON and schema-invalid AI output gracefully for manual fallback', () => {
    const malformed = validateAndNormalizeAiOutput('{not valid json');
    expect(malformed.ok).toBe(false);
    expect(malformed.error).toContain('malformed JSON');

    const badSchema = validateAndNormalizeAiOutput(
      JSON.stringify({
        workloads: [
          {
            label: 'Broken',
            provider: 'unknown-provider',
            modelId: 'foo',
            monthlyRequests: -5,
          },
        ],
      })
    );
    expect(badSchema.ok).toBe(false);
    expect(badSchema.error).toContain('schema');
  });

  it('3. enforces intake max length (2,000 chars) and lead email validation', () => {
    const tooLong = IntakeRequestSchema.safeParse({
      description: 'a'.repeat(2001),
    });
    expect(tooLong.success).toBe(false);

    const badEmail = LeadCaptureSchema.safeParse({
      email: 'not-an-email',
      workloads: [
        {
          id: '1',
          label: 'Test',
          provider: 'openai',
          modelId: 'gpt-4o',
          monthlyRequests: 1000,
          avgInputTokens: 500,
          avgOutputTokens: 100,
          taskType: 'chat',
          qualityRequirement: 'good_enough',
          repeatedPrefixPct: 0,
          batchEligiblePct: 0,
        },
      ],
    });
    expect(badEmail.success).toBe(false);
  });
});
