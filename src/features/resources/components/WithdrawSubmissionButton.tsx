'use client';

import { useState } from 'react';
import { useRouter } from 'next/navigation';
import { Trash2 } from 'lucide-react';

interface WithdrawSubmissionButtonProps {
  resourceId: string;
  title: string;
}

export function WithdrawSubmissionButton({
  resourceId,
  title,
}: WithdrawSubmissionButtonProps) {
  const router = useRouter();
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function handleWithdraw() {
    if (!window.confirm(`Withdraw and delete your submission "${title}"?`)) {
      return;
    }
    setBusy(true);
    setError(null);
    try {
      const res = await fetch(
        `/api/resources?id=${encodeURIComponent(resourceId)}`,
        { method: 'DELETE' }
      );
      if (!res.ok) {
        const json = (await res.json().catch(() => ({}))) as { error?: string };
        setError(json.error ?? 'Could not withdraw submission.');
      } else {
        router.refresh();
      }
    } catch {
      setError('Network error while withdrawing submission.');
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="flex flex-col items-end gap-1">
      <button
        type="button"
        disabled={busy}
        onClick={handleWithdraw}
        className="inline-flex items-center gap-1 rounded-md border border-red-200 px-2 py-1 text-[11px] font-medium text-red-700 hover:bg-red-50 disabled:opacity-50"
      >
        <Trash2 className="h-3 w-3" />
        {busy ? 'Removing...' : 'Withdraw'}
      </button>
      {error && <span className="text-[10px] text-red-700">{error}</span>}
    </div>
  );
}
