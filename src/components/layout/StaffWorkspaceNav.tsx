import Link from 'next/link';
import { Shield, ShieldCheck, Upload } from 'lucide-react';

interface StaffWorkspaceNavProps {
  current: 'admin' | 'moderation' | 'upload';
  canAdmin: boolean;
  canModerate: boolean;
  canUpload: boolean;
  roleLabel: string;
}

export function StaffWorkspaceNav({
  current,
  canAdmin,
  canModerate,
  canUpload,
  roleLabel,
}: StaffWorkspaceNavProps) {
  const items = [
    canAdmin
      ? { id: 'admin' as const, label: 'Admin Console', href: '/test/admin', icon: ShieldCheck }
      : null,
    canModerate
      ? { id: 'moderation' as const, label: 'Moderation Queue', href: '/test/moderation', icon: Shield }
      : null,
    canUpload
      ? { id: 'upload' as const, label: 'Upload Material', href: '/test/upload', icon: Upload }
      : null,
  ].filter((item): item is NonNullable<typeof item> => Boolean(item));

  if (items.length <= 1) return null;

  return (
    <div className="mb-5 flex flex-wrap items-center justify-between gap-2 rounded-xl border border-neutral-200 bg-white px-3 py-2">
      <div className="flex flex-wrap items-center gap-1.5">
        {items.map(({ id, label, href, icon: Icon }) => (
          <Link
            key={id}
            href={href}
            aria-current={current === id ? 'page' : undefined}
            className={`inline-flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-medium transition ${
              current === id
                ? 'bg-neutral-900 text-white dark:bg-emerald-600'
                : 'text-neutral-700 hover:bg-neutral-100'
            }`}
          >
            <Icon className="h-3.5 w-3.5" />
            <span>{label}</span>
          </Link>
        ))}
      </div>
      <span className="rounded-md bg-neutral-100 px-2 py-0.5 text-[11px] font-semibold uppercase tracking-wide text-neutral-600">
        {roleLabel}
      </span>
    </div>
  );
}
