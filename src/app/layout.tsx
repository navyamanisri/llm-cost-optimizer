import type { Metadata } from 'next';
import './globals.css';

const appUrl = process.env.NEXT_PUBLIC_APP_URL || 'http://localhost:3000';

export const metadata: Metadata = {
  metadataBase: new URL(appUrl),
  title: 'LLM Cost Optimizer | Cut Your AI API Bill Without Losing Quality',
  description:
    'Free deterministic LLM cost calculator by Meterline. Benchmark model downgrades, prompt caching, batch pricing, and smart routing across 6 providers.',
  openGraph: {
    title: 'LLM Cost Optimizer by Meterline',
    description:
      'See what your LLM stack costs today and how much you can save with model downgrades, prompt caching, batching, and routing.',
    type: 'website',
  },
  twitter: {
    card: 'summary_large_image',
    title: 'LLM Cost Optimizer by Meterline',
    description:
      'Instant deterministic LLM API cost breakdown across OpenAI, Anthropic, Gemini, Mistral, DeepSeek, and Groq.',
  },
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="en" className="h-full antialiased">
      <body className="min-h-full flex flex-col bg-white text-slate-900">
        {children}
      </body>
    </html>
  );
}
