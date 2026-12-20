import { describe, expect, it, vi, afterEach } from 'vitest';
import { NextRequest } from 'next/server';
import { POST } from '@/app/api/reports/route';
import { GET } from '@/app/api/reports/[id]/route';
import { optimizeWorkloads } from '@/lib/engine/cost-engine';
import {
  generatePublicSlug,
  getPublicReport,
  saveReport,
} from '@/lib/storage/reports';
import { WorkloadLine } from '@/lib/types';

describe('Public Report Access & Privacy', () => {
  afterEach(() => {
    vi.unstubAllEnvs();
  });

  it('1. generates unambiguous slugs without 0, O, 1, l, or I', () => {
    for (let i = 0; i < 20; i++) {
      const slug = generatePublicSlug();
      expect(slug).toHaveLength(8);
      expect(slug).not.toMatch(/[0O1lI_-]/);
    }
  });

  it('2. fetches a saved report without authentication and strips all private lead fields', async () => {
    vi.stubEnv('NEXT_PUBLIC_SUPABASE_URL', '');
    vi.stubEnv('SUPABASE_SERVICE_ROLE_KEY', '');

    const workloads: WorkloadLine[] = [
      {
        id: 'w-priv-1',
        label: 'Support Bot',
        provider: 'openai',
        modelId: 'gpt-4o',
        monthlyRequests: 40_000,
        avgInputTokens: 1_500,
        avgOutputTokens: 300,
        taskType: 'chat',
        qualityRequirement: 'good_enough',
        repeatedPrefixPct: 50,
        batchEligiblePct: 0,
      },
    ];
    const result = optimizeWorkloads(workloads);

    const saved = await saveReport({
      workloads,
      result,
      email: 'private-founder@secret-startup.io',
      companyName: 'Secret Startup Inc',
      role: 'CTO',
      spendBand: '10k_50k',
      wantsPriceAlerts: true,
    });

    const publicReport = await getPublicReport(saved.publicSlug);
    expect(publicReport).not.toBeNull();
    expect(publicReport!.publicSlug).toBe(saved.publicSlug);
    expect(publicReport!.workloads).toHaveLength(1);

    const serialized = JSON.stringify(publicReport);
    expect(serialized).not.toContain('private-founder@secret-startup.io');
    expect(serialized).not.toContain('Secret Startup Inc');
    expect(serialized).not.toContain('10k_50k');
    expect(serialized).not.toContain('companyName');

    const req = new NextRequest(
      `http://localhost:3000/api/reports/${saved.publicSlug}`
    );
    const res = await GET(req, {
      params: Promise.resolve({ id: saved.publicSlug }),
    });
    expect(res.status).toBe(200);
    const json = await res.json();
    expect(json.ok).toBe(true);
    const apiSerialized = JSON.stringify(json);
    expect(apiSerialized).not.toContain('private-founder@secret-startup.io');
    expect(apiSerialized).not.toContain('Secret Startup Inc');
    expect(apiSerialized).not.toContain('email');
    expect(apiSerialized).not.toContain('companyName');
  });

  it('3. returns 404 only when the public slug does not exist', async () => {
    vi.stubEnv('NEXT_PUBLIC_SUPABASE_URL', '');
    vi.stubEnv('SUPABASE_SERVICE_ROLE_KEY', '');

    const req = new NextRequest(
      'http://localhost:3000/api/reports/nonexistent99'
    );
    const res = await GET(req, {
      params: Promise.resolve({ id: 'nonexistent99' }),
    });
    expect(res.status).toBe(404);
  });

  it('4. deduplicates identical POST /api/reports submissions within 60s and rejects invalid payloads', async () => {
    vi.stubEnv('NEXT_PUBLIC_SUPABASE_URL', '');
    vi.stubEnv('SUPABASE_SERVICE_ROLE_KEY', '');
    vi.stubEnv('RESEND_API_KEY', '');

    const payload = {
      email: 'dedup-test@example.com',
      companyName: 'Dedup Co',
      workloads: [
        {
          id: 'w-dedup-1',
          label: 'Chat',
          provider: 'openai',
          modelId: 'gpt-4o',
          monthlyRequests: 25_000,
          avgInputTokens: 1_000,
          avgOutputTokens: 200,
          taskType: 'chat',
          qualityRequirement: 'good_enough',
          repeatedPrefixPct: 0,
          batchEligiblePct: 0,
        },
      ],
    };

    const req1 = new NextRequest('http://localhost:3000/api/reports', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', 'x-real-ip': '10.0.0.99' },
      body: JSON.stringify(payload),
    });
    const res1 = await POST(req1);
    expect(res1.status).toBe(200);
    const json1 = await res1.json();
    expect(json1.ok).toBe(true);
    expect(json1.deduplicated).toBeUndefined();

    const req2 = new NextRequest('http://localhost:3000/api/reports', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', 'x-real-ip': '10.0.0.99' },
      body: JSON.stringify(payload),
    });
    const res2 = await POST(req2);
    expect(res2.status).toBe(200);
    const json2 = await res2.json();
    expect(json2.ok).toBe(true);
    expect(json2.deduplicated).toBe(true);
    expect(json2.publicSlug).toBe(json1.publicSlug);
    expect(json2.emailStatus).toBe('skipped_duplicate');

    const badReq = new NextRequest('http://localhost:3000/api/reports', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', 'x-real-ip': '10.0.0.99' },
      body: '{bad-json',
    });
    const badRes = await POST(badReq);
    expect(badRes.status).toBe(400);
  });
});
