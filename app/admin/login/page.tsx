// app/admin/login/page.tsx
import React from 'react';
import type { Metadata } from 'next';
import Image from 'next/image';
import Link from 'next/link';
import { LoginForm } from '@/components/admin/login-form';

export const metadata: Metadata = {
  title: 'Admin Login',
  robots: {
    index: false,
    follow: false,
  },
};

interface LoginPageProps {
  searchParams: Promise<{ redirectTo?: string }>;
}

export default async function AdminLoginPage({ searchParams }: LoginPageProps) {
  const { redirectTo } = await searchParams;

  return (
    <div className="grid min-h-svh lg:grid-cols-2 bg-background text-foreground relative">
      {/* Left Column: Interactive Login Form */}
      <div className="flex flex-col gap-4 p-6 md:p-10 relative z-10 justify-between">
        <div className="flex justify-start">
          <Link
            href="/"
            className="flex items-center gap-2.5 font-mono text-sm tracking-widest font-bold text-foreground group"
          >
            <span>FNH.</span>
          </Link>
        </div>

        <div className="flex flex-1 items-center justify-center">
          <div className="w-full max-w-xs">
            <LoginForm redirectTo={redirectTo} />
          </div>
        </div>
      </div>

      {/* Right Column: Visual Cover */}
      <div className="relative hidden lg:block bg-surface border-l border-border overflow-hidden">
        <Image
          src="/images/admin/login-cover.jpg"
          alt="Admin workspace cover"
          fill
          priority
          sizes="50vw"
          className="object-cover"
        />
      </div>
    </div>
  );
}
