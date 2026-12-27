'use client';

import { useLinkStatus } from 'next/link';
import { ArrowRight, Loader2 } from 'lucide-react';

interface LinkPendingArrowProps {
  className?: string;
}

export function LinkPendingArrow({ className = 'h-3.5 w-3.5' }: LinkPendingArrowProps) {
  const { pending } = useLinkStatus();
  if (pending) {
    return (
      <Loader2
        aria-label="Loading"
        className={`${className} animate-spin text-emerald-600`}
      />
    );
  }
  return (
    <ArrowRight
      className={`${className} transition group-hover:translate-x-0.5`}
    />
  );
}
