'use client';

import React, { useEffect, useRef, useState } from 'react';
import gsap from 'gsap';
import { Send, CheckCircle2, AlertCircle, RefreshCw } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Textarea } from '@/components/ui/textarea';
import { Label } from '@/components/ui/label';

interface ContactFormProps {
  contactEmail?: string;
}

export function ContactForm({
  contactEmail = 'ferrynoerhendriawan18@gmail.com',
}: ContactFormProps) {
  const [submitted, setSubmitted] = useState(false);
  const [loading, setLoading] = useState(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [honeypot, setHoneypot] = useState('');
  const successCardRef = useRef<HTMLDivElement>(null);
  const [formData, setFormData] = useState({
    name: '',
    email: '',
    subject: 'Internship Opportunity',
    message: '',
  });

  useEffect(() => {
    if (!submitted || !successCardRef.current || typeof window === 'undefined') return;
    if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) return;

    const ctx = gsap.context(() => {
      gsap.fromTo(
        successCardRef.current,
        { scale: 0.97, y: 12, opacity: 0 },
        {
          scale: 1,
          y: 0,
          opacity: 1,
          duration: 0.45,
          ease: 'power3.out',
          clearProps: 'transform,opacity',
        }
      );
    });

    return () => ctx.revert();
  }, [submitted]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (honeypot.trim()) {
      setSubmitted(true);
      return;
    }
    setLoading(true);
    setErrorMessage(null);

    try {
      const response = await fetch('https://api.web3forms.com/submit', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Accept: 'application/json',
        },
        body: JSON.stringify({
          access_key:
            process.env.NEXT_PUBLIC_WEB3FORMS_KEY ||
            '22850c15-9843-4a16-a079-44371a863d40',
          name: formData.name,
          email: formData.email,
          subject: `[Portfolio Inquiry] ${formData.subject} · ${formData.name}`,
          message: formData.message,
          from_name: 'Ferry Portfolio Contact Form',
          botcheck: '',
        }),
      });

      const result = await response.json();

      if (result.success) {
        setSubmitted(true);
      } else {
        setErrorMessage(
          result.message ||
            'Failed to deliver message. Please reach out via email directly.'
        );
      }
    } catch {
      setErrorMessage(
        'Network error encountered. Please check your connection or contact me via email directly.'
      );
    } finally {
      setLoading(false);
    }
  };

  if (submitted) {
    return (
      <div
        ref={successCardRef}
        aria-live="polite"
        className="w-full rounded-2xl bg-surface border border-border p-8 sm:p-12 text-center space-y-4"
      >
        <div className="w-12 h-12 rounded-full bg-accent/10 border border-accent/30 text-accent flex items-center justify-center mx-auto">
          <CheckCircle2 className="w-6 h-6" aria-hidden="true" />
        </div>
        <h2 className="text-xl font-bold text-foreground">
          Message Received
        </h2>
        <p className="text-sm text-muted max-w-md mx-auto leading-relaxed">
          Thank you for getting in touch, {formData.name || 'there'}. I have received your message and will review it shortly.
        </p>
        <div className="pt-2">
          <Button
            type="button"
            variant="outline"
            size="md"
            onClick={() => {
              setSubmitted(false);
              setFormData({
                name: '',
                email: '',
                subject: 'Internship Opportunity',
                message: '',
              });
            }}
            className="cursor-pointer font-mono text-xs min-h-11"
          >
            Send another message
          </Button>
        </div>
      </div>
    );
  }

  return (
    <div className="w-full rounded-2xl bg-surface border border-border p-6 sm:p-8 space-y-6">
      <div className="space-y-1.5 pb-4 border-b border-border/80">
        <h2 className="text-lg sm:text-xl font-bold text-foreground">
          Send a Message
        </h2>
        <p className="text-sm text-muted">
          Direct inquiry regarding projects, internships, or engineering discussions.
        </p>
      </div>

      <form onSubmit={handleSubmit} className="space-y-5">
        <div className="hidden" aria-hidden="true">
          <input
            type="text"
            name="botcheck"
            value={honeypot}
            onChange={(e) => setHoneypot(e.target.value)}
            tabIndex={-1}
            autoComplete="off"
          />
        </div>

        {errorMessage && (
          <div
            role="alert"
            className="p-4 rounded-xl bg-red-50 dark:bg-red-950/60 border border-red-200 dark:border-red-900/80 text-sm text-red-800 dark:text-red-200 flex items-start gap-3"
          >
            <AlertCircle
              className="w-4 h-4 text-red-600 dark:text-red-400 shrink-0 mt-0.5"
              aria-hidden="true"
            />
            <div className="space-y-1">
              <p className="font-semibold">{errorMessage}</p>
              <p className="text-xs text-red-700 dark:text-red-300">
                Direct email:{' '}
                <a
                  href={`mailto:${contactEmail}`}
                  className="underline font-mono font-medium"
                >
                  {contactEmail}
                </a>
              </p>
            </div>
          </div>
        )}

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <div className="space-y-1.5">
            <Label
              htmlFor="name"
              className="text-xs font-mono uppercase tracking-wider text-muted"
            >
              Your Name
            </Label>
            <Input
              id="name"
              type="text"
              required
              value={formData.name}
              onChange={(e) =>
                setFormData({ ...formData, name: e.target.value })
              }
              placeholder="Name or Organization"
              className="bg-surface-raised border-border rounded-xl text-base sm:text-sm h-11 min-h-11"
            />
          </div>

          <div className="space-y-1.5">
            <Label
              htmlFor="email"
              className="text-xs font-mono uppercase tracking-wider text-muted"
            >
              Email Address
            </Label>
            <Input
              id="email"
              type="email"
              required
              value={formData.email}
              onChange={(e) =>
                setFormData({ ...formData, email: e.target.value })
              }
              placeholder="name@example.com"
              className="bg-surface-raised border-border rounded-xl text-base sm:text-sm h-11 min-h-11"
            />
          </div>
        </div>

        <div className="space-y-1.5">
          <Label
            htmlFor="subject"
            className="text-xs font-mono uppercase tracking-wider text-muted"
          >
            Inquiry Type
          </Label>
          <select
            id="subject"
            value={formData.subject}
            onChange={(e) =>
              setFormData({ ...formData, subject: e.target.value })
            }
            className="flex h-11 min-h-11 w-full rounded-xl border border-border bg-surface-raised px-3 py-2 text-base sm:text-sm text-foreground focus-visible:outline-none focus-visible:border-accent focus-visible:ring-2 focus-visible:ring-accent transition-colors cursor-pointer"
          >
            <option value="Internship Opportunity" className="bg-surface text-foreground">
              Internship Opportunity
            </option>
            <option value="Client Project Inquiry" className="bg-surface text-foreground">
              Client Project Inquiry
            </option>
            <option value="Technical Collaboration" className="bg-surface text-foreground">
              Technical Collaboration
            </option>
            <option value="General Inquiry" className="bg-surface text-foreground">
              General Inquiry
            </option>
          </select>
        </div>

        <div className="space-y-1.5">
          <Label
            htmlFor="message"
            className="text-xs font-mono uppercase tracking-wider text-muted"
          >
            Message
          </Label>
          <Textarea
            id="message"
            required
            rows={5}
            value={formData.message}
            onChange={(e) =>
              setFormData({ ...formData, message: e.target.value })
            }
            placeholder="Briefly describe your project, timeline, or engineering opportunity..."
            className="bg-surface-raised border-border rounded-xl min-h-[120px] text-base sm:text-sm"
          />
        </div>

        <Button
          type="submit"
          variant="primary"
          size="lg"
          disabled={loading}
          className="w-full rounded-xl min-h-12 cursor-pointer"
        >
          {loading ? (
            <span className="inline-flex items-center gap-2">
              <RefreshCw className="w-4 h-4 animate-spin" aria-hidden="true" />
              <span>Delivering message...</span>
            </span>
          ) : (
            <>
              <Send className="w-4 h-4" aria-hidden="true" />
              <span>Send Message</span>
            </>
          )}
        </Button>
      </form>
    </div>
  );
}
