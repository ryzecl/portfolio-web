// app/not-found.tsx
import React from 'react';
import Link from 'next/link';
import { Button } from '@/components/ui/button';
import { AmbientGridBackground } from '@/components/ui/ambient-grid-background';
import { ArrowLeft, FolderKanban, Terminal } from 'lucide-react';

export default function NotFound() {
  return (
    <div className="relative min-h-[85vh] flex items-center justify-center p-4 sm:p-6 bg-background text-foreground overflow-x-clip">
      <AmbientGridBackground fixed={false} />
      <div className="relative z-10 w-full max-w-md mx-auto text-center space-y-6">
        <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-surface border border-border text-accent font-mono text-xs shadow-2xs">
          <Terminal className="w-3.5 h-3.5" aria-hidden="true" />
          <span>404 // NOT_FOUND</span>
        </div>

        <div className="space-y-2">
          <div className="font-mono text-6xl sm:text-7xl font-extrabold tracking-tighter text-foreground/20 select-none">
            404
          </div>
          <h1 className="text-2xl sm:text-3xl font-bold tracking-tight text-foreground font-mono">
            Page Not Found
          </h1>
          <p className="text-xs sm:text-sm text-muted leading-relaxed max-w-sm mx-auto">
            The URL or case study you requested does not exist or has been moved.
          </p>
        </div>

        <div className="pt-2 flex flex-col sm:flex-row items-center justify-center gap-3">
          <Button asChild variant="primary" size="md" className="w-full sm:w-auto font-mono text-xs">
            <Link href="/">
              <ArrowLeft className="w-4 h-4 mr-1.5" aria-hidden="true" />
              <span>Back to Home</span>
            </Link>
          </Button>

          <Button asChild variant="secondary" size="md" className="w-full sm:w-auto font-mono text-xs">
            <Link href="/projects">
              <FolderKanban className="w-4 h-4 mr-1.5 text-accent" aria-hidden="true" />
              <span>Explore Projects</span>
            </Link>
          </Button>
        </div>
      </div>
    </div>
  );
}
