'use client';

import { useEffect, useState } from 'react';
import { X } from 'lucide-react';

export interface AdminActionModalConfig {
  title: string;
  description: string;
  confirmLabel: string;
  tone?: 'default' | 'warning' | 'danger';
  requireTextMatch?: string;
  requireTextLabel?: string;
  showReasonInput?: boolean;
  reasonLabel?: string;
  reasonPlaceholder?: string;
  reasonRequired?: boolean;
  initialReason?: string;
  showDurationSelect?: boolean;
  initialDuration?: '24h' | '7d' | '30d' | '876000h';
  showDateInput?: boolean;
  dateLabel?: string;
  initialDate?: string;
  allowClearDate?: boolean;
  onConfirm: (values: {
    reason: string;
    duration: '24h' | '7d' | '30d' | '876000h';
    date: string;
  }) => Promise<void> | void;
}

interface AdminActionModalProps {
  config: AdminActionModalConfig | null;
  onClose: () => void;
}

export function AdminActionModal({ config, onClose }: AdminActionModalProps) {
  const [reason, setReason] = useState('');
  const [duration, setDuration] = useState<'24h' | '7d' | '30d' | '876000h'>('7d');
  const [date, setDate] = useState('');
  const [confirmText, setConfirmText] = useState('');
  const [submitting, setSubmitting] = useState(false);

  useEffect(() => {
    if (!config) return;
    setReason(config.initialReason ?? '');
    setDuration(config.initialDuration ?? '7d');
    setDate(config.initialDate ?? '');
    setConfirmText('');
    setSubmitting(false);
  }, [config]);

  useEffect(() => {
    if (!config) return;
    function onKeyDown(e: KeyboardEvent) {
      if (e.key === 'Escape' && !submitting) onClose();
    }
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [config, onClose, submitting]);

  if (!config) return null;

  const textMatchOk =
    !config.requireTextMatch || confirmText.trim() === config.requireTextMatch;
  const reasonOk =
    !config.showReasonInput ||
    !config.reasonRequired ||
    reason.trim().length >= 3;
  const canSubmit = !submitting && textMatchOk && reasonOk;

  const confirmBtnClass =
    config.tone === 'danger'
      ? 'bg-red-600 text-white hover:bg-red-700'
      : config.tone === 'warning'
        ? 'bg-amber-600 text-white hover:bg-amber-700'
        : 'bg-emerald-700 text-white hover:bg-emerald-800';

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (!config || !canSubmit) return;
    setSubmitting(true);
    try {
      await config.onConfirm({
        reason: reason.trim(),
        duration,
        date: date.trim(),
      });
      onClose();
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="admin-action-modal-title"
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4 backdrop-blur-[1px]"
      onClick={() => {
        if (!submitting) onClose();
      }}
    >
      <div
        className="w-full max-w-md rounded-2xl border border-neutral-200 bg-white p-5 shadow-xl"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-start justify-between gap-3">
          <div>
            <h3
              id="admin-action-modal-title"
              className="text-base font-semibold text-neutral-900"
            >
              {config.title}
            </h3>
            <p className="mt-1 text-xs leading-relaxed text-neutral-600">
              {config.description}
            </p>
          </div>
          <button
            type="button"
            disabled={submitting}
            onClick={onClose}
            aria-label="Close modal"
            className="rounded-lg p-1 text-neutral-400 hover:bg-neutral-100 hover:text-neutral-700"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="mt-4 space-y-3">
          {config.showDurationSelect && (
            <div>
              <label className="block text-xs font-medium text-neutral-700">
                Suspension duration
              </label>
              <select
                value={duration}
                onChange={(e) => setDuration(e.target.value as typeof duration)}
                className="mt-1 w-full rounded-lg border border-neutral-300 bg-white px-3 py-2 text-xs"
              >
                <option value="24h">24 hours</option>
                <option value="7d">7 days</option>
                <option value="30d">30 days</option>
                <option value="876000h">Permanent</option>
              </select>
            </div>
          )}

          {config.showDateInput && (
            <div>
              <div className="flex items-center justify-between">
                <label className="block text-xs font-medium text-neutral-700">
                  {config.dateLabel ?? 'Date'}
                </label>
                {config.allowClearDate && date && (
                  <button
                    type="button"
                    onClick={() => setDate('')}
                    className="text-[11px] font-medium text-emerald-700 hover:underline"
                  >
                    Clear (no expiry)
                  </button>
                )}
              </div>
              <input
                type="date"
                value={date}
                onChange={(e) => setDate(e.target.value)}
                className="mt-1 w-full rounded-lg border border-neutral-300 bg-white px-3 py-2 text-xs"
              />
            </div>
          )}

          {config.showReasonInput && (
            <div>
              <label className="block text-xs font-medium text-neutral-700">
                {config.reasonLabel ?? 'Reason'}
                {config.reasonRequired ? ' (min 3 characters)' : ' (optional)'}
              </label>
              <textarea
                rows={3}
                value={reason}
                onChange={(e) => setReason(e.target.value)}
                placeholder={config.reasonPlaceholder ?? 'Provide a brief reason for audit logs...'}
                className="mt-1 w-full rounded-lg border border-neutral-300 px-3 py-2 text-xs"
              />
            </div>
          )}

          {config.requireTextMatch && (
            <div>
              <label className="block text-xs font-medium text-neutral-700">
                {config.requireTextLabel ?? (
                  <>
                    Type <strong className="font-mono">{config.requireTextMatch}</strong> to confirm
                  </>
                )}
              </label>
              <input
                type="text"
                autoFocus
                value={confirmText}
                onChange={(e) => setConfirmText(e.target.value)}
                placeholder={config.requireTextMatch}
                className="mt-1 w-full rounded-lg border border-neutral-300 px-3 py-2 text-xs font-mono"
              />
            </div>
          )}

          <div className="flex items-center justify-end gap-2 border-t border-neutral-100 pt-3">
            <button
              type="button"
              disabled={submitting}
              onClick={onClose}
              className="rounded-lg border border-neutral-200 bg-white px-3 py-1.5 text-xs font-medium text-neutral-700 hover:bg-neutral-50"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={!canSubmit}
              className={`rounded-lg px-3.5 py-1.5 text-xs font-medium transition disabled:cursor-not-allowed disabled:opacity-50 ${confirmBtnClass}`}
            >
              {submitting ? 'Processing...' : config.confirmLabel}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
