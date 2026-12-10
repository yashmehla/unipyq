'use client';

import { useState } from 'react';
import { Flag, Loader2 } from 'lucide-react';
import {
  TurnstileWidget,
  turnstileIsRequired,
} from '@/lib/security/TurnstileWidget';

export function ReportForm({ resourceId }: { resourceId: string }) {
  const [reason, setReason] = useState<
    'wrong_paper' | 'broken_link' | 'copyright' | 'personal_info' | 'other'
  >('wrong_paper');
  const [details, setDetails] = useState('');
  const [contactEmail, setContactEmail] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [submitted, setSubmitted] = useState(false);
  const [turnstileToken, setTurnstileToken] = useState<string | null>(null);
  const [turnstileResetKey, setTurnstileResetKey] = useState(0);

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    if (turnstileIsRequired && !turnstileToken) {
      setError('Complete the bot verification before submitting.');
      return;
    }
    setSubmitting(true);

    try {
      const res = await fetch('/api/reports', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          resource_id: resourceId,
          reason,
          details,
          reporter_contact_email: contactEmail,
          turnstile_token: turnstileToken ?? undefined,
        }),
      });
      const json = (await res.json()) as { error?: string };
      if (!res.ok) {
        setError(
          json.error === 'Bot verification failed'
            ? 'Bot verification failed. Please retry; if it persists, check the Cloudflare site key, secret key, and allowed hostname.'
            : (json.error ?? 'Failed to submit report.')
        );
        setTurnstileToken(null);
        setTurnstileResetKey((key) => key + 1);
        setSubmitting(false);
        return;
      }
      setSubmitted(true);
    } catch {
      setError('Network error while submitting report.');
      setTurnstileToken(null);
      setTurnstileResetKey((key) => key + 1);
    } finally {
      setSubmitting(false);
    }
  }

  if (submitted) {
    return (
      <div className="rounded-2xl border border-emerald-200 bg-emerald-50 p-6 text-sm text-emerald-900">
        Thank you. Your report has been logged for moderator review.
      </div>
    );
  }

  return (
    <form
      onSubmit={handleSubmit}
      className="space-y-4 rounded-2xl border border-neutral-200 bg-white p-6 shadow-sm"
    >
      <div>
        <label className="block text-sm font-medium text-neutral-700">
          Reason
        </label>
        <select
          value={reason}
          onChange={(e) =>
            setReason(
              e.target.value as
                | 'wrong_paper'
                | 'broken_link'
                | 'copyright'
                | 'personal_info'
                | 'other'
            )
          }
          className="mt-1 w-full rounded-lg border border-neutral-300 bg-white px-3 py-2 text-sm"
        >
          <option value="wrong_paper">Wrong paper / wrong subject</option>
          <option value="broken_link">Broken link / unreadable PDF</option>
          <option value="copyright">Copyright / textbook scan / paid course</option>
          <option value="personal_info">Contains personal information</option>
          <option value="other">Other issue</option>
        </select>
      </div>

      <div>
        <label className="block text-sm font-medium text-neutral-700">
          Details
        </label>
        <textarea
          required
          minLength={8}
          rows={4}
          value={details}
          onChange={(e) => setDetails(e.target.value)}
          placeholder="Describe what is wrong or provide takedown details..."
          className="mt-1 w-full rounded-lg border border-neutral-300 px-3 py-2 text-sm"
        />
      </div>

      <div>
        <label className="block text-sm font-medium text-neutral-700">
          Contact Email (optional, for takedown follow-up)
        </label>
        <input
          type="email"
          value={contactEmail}
          onChange={(e) => setContactEmail(e.target.value)}
          placeholder="you@example.com"
          className="mt-1 w-full rounded-lg border border-neutral-300 px-3 py-2 text-sm"
        />
      </div>

      {error && (
        <p className="rounded-lg bg-red-50 px-3 py-2 text-xs text-red-700">
          {error}
        </p>
      )}
      <TurnstileWidget
        onTokenChange={setTurnstileToken}
        resetKey={turnstileResetKey}
      />

      <button
        type="submit"
        disabled={submitting || (turnstileIsRequired && !turnstileToken)}
        className="inline-flex items-center gap-2 rounded-lg bg-amber-600 px-4 py-2.5 text-sm font-medium text-white hover:bg-amber-700 disabled:opacity-60"
      >
        {submitting ? (
          <Loader2 className="h-4 w-4 animate-spin" />
        ) : (
          <Flag className="h-4 w-4" />
        )}
        Submit Report
      </button>
    </form>
  );
}
