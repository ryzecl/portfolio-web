// app/not-found.tsx
import React from 'react';
import { Button } from '@/components/ui/button';
import { AmbientGridBackground } from '@/components/ui/ambient-grid-background';
import { DinoRunnerGame } from '@/components/ui/dino-runner-game';
import { ArrowLeft, FolderKanban, FileText } from 'lucide-react';

export default function NotFound() {
  return (
    <div className="relative min-h-dvh flex items-center justify-center px-4 py-10 sm:py-14 bg-background text-foreground overflow-x-clip">
      <AmbientGridBackground fixed={false} />

      <div className="relative z-10 w-full max-w-4xl mx-auto space-y-6 sm:space-y-8">
        <header className="text-center space-y-2.5">
          <h1 className="text-3xl sm:text-5xl font-black tracking-tight text-foreground text-balance">
            Page not found.
          </h1>
          <p className="text-sm sm:text-base text-muted leading-relaxed max-w-md mx-auto">
            This route does not exist or has been moved. Jump a few cacti while you are here, or head back to the portfolio.
          </p>
        </header>

        <DinoRunnerGame />

        <nav
          aria-label="Recovery navigation"
          className="flex flex-wrap items-center justify-center gap-2.5 sm:gap-3 pt-1"
        >
          <Button
            href="/"
            variant="primary"
            size="md"
            className="min-h-11 group"
          >
            <ArrowLeft className="w-4 h-4 transition-transform group-hover:-translate-x-0.5" aria-hidden="true" />
            <span>Back to Home</span>
          </Button>

          <Button
            href="/projects"
            variant="secondary"
            size="md"
            className="min-h-11 group"
          >
            <FolderKanban className="w-4 h-4 text-accent group-hover:text-background transition-colors" aria-hidden="true" />
            <span>Browse Projects</span>
          </Button>

          <Button
            href="/credentials"
            variant="outline"
            size="md"
            className="min-h-11 group"
          >
            <FileText className="w-4 h-4 text-muted group-hover:text-background transition-colors" aria-hidden="true" />
            <span>View Resume</span>
          </Button>
        </nav>
      </div>
    </div>
  );
}
