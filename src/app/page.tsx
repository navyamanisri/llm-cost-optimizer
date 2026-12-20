import { Hero } from '@/components/Hero';
import { LandingSections } from '@/components/LandingSections';
import { Navbar } from '@/components/Navbar';
import { WorkloadOptimizer } from '@/components/WorkloadOptimizer';

export default function Home() {
  return (
    <div className="flex min-h-screen flex-col bg-white">
      <Navbar />
      <main className="flex-1">
        <Hero />
        <WorkloadOptimizer />
        <LandingSections />
      </main>
    </div>
  );
}
