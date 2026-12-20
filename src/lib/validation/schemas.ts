import { z } from 'zod';
import { MODELS } from '@/data/models';

const VALID_MODEL_IDS = MODELS.map((m) => m.id);

export const ProviderIdSchema = z.enum([
  'openai',
  'anthropic',
  'google',
  'mistral',
  'deepseek',
  'groq',
]);

export const TaskTypeSchema = z.enum([
  'chat',
  'classification',
  'summarisation',
  'code',
  'rag',
  'agentic',
]);

export const QualityRequirementSchema = z.enum([
  'must_stay_frontier',
  'good_enough',
  'cheapest_that_works',
]);

export const WorkloadLineSchema = z.object({
  id: z.string().min(1),
  label: z.string().min(1).max(120),
  provider: ProviderIdSchema,
  modelId: z.string().refine((val) => VALID_MODEL_IDS.includes(val), {
    message: 'Unknown modelId',
  }),
  monthlyRequests: z.number().int().min(1).max(1_000_000_000),
  avgInputTokens: z.number().int().min(1).max(2_000_000),
  avgOutputTokens: z.number().int().min(1).max(500_000),
  taskType: TaskTypeSchema,
  qualityRequirement: QualityRequirementSchema,
  repeatedPrefixPct: z.number().min(0).max(100),
  batchEligiblePct: z.number().min(0).max(100),
  inferredFields: z.array(z.string()).optional(),
});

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

export const LeadCaptureSchema = z.object({
  email: z
    .string()
    .trim()
    .email('Please enter a valid work or personal email address.')
    .max(254)
    .optional()
    .or(z.literal('')),
  companyName: z.string().trim().max(120).optional().default(''),
  role: z.string().trim().max(80).optional().default(''),
  spendBand: z
    .enum(['under_500', '500_2k', '2k_10k', '10k_50k', 'over_50k', ''])
    .optional()
    .default(''),
  wantsPriceAlerts: z.boolean().optional().default(false),
  workloads: z.array(WorkloadLineSchema).min(1).max(20),
});

export const IntakeRequestSchema = z.object({
  description: z
    .string()
    .trim()
    .min(10, 'Please describe your workload in at least 10 characters.')
    .max(2000, 'Description must be 2,000 characters or fewer.'),
});
