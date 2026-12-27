import Link from 'next/link';
import { Shield, ShieldCheck, SlidersHorizontal, Upload } from 'lucide-react';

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
  const isSuperAdmin = roleLabel.toLowerCase().includes('superadmin');
  const items = [
    canAdmin
      ? {
          id: 'admin' as const,
          label: isSuperAdmin ? 'Admin' : 'Manage',
          href: '/test/admin',
          icon: isSuperAdmin ? ShieldCheck : SlidersHorizontal,
        }
      : null,
    canModerate
      ? {
          id: 'moderation' as const,
          label: 'Moderation',
          href: canAdmin ? '/test/admin?tab=moderation' : '/test/moderation',
          icon: Shield,
        }
      : null,
    canUpload
      ? { id: 'upload' as const, label: 'Upload', href: '/test/upload', icon: Upload }
      : null,
  ].filter((item): item is NonNullable<typeof item> => Boolean(item));

  if (items.length <= 1) return null;

  return (
    <div className="mb-6 flex flex-wrap items-center justify-between gap-2 border-b border-neutral-200 pb-3">
      <div className="flex flex-wrap items-center gap-1">
        {items.map(({ id, label, href, icon: Icon }) => (
          <Link
            key={id}
            href={href}
            aria-current={current === id ? 'page' : undefined}
            className={`inline-flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-medium transition ${
              current === id
                ? 'bg-neutral-900 text-white dark:bg-neutral-100 dark:text-neutral-950'
                : 'text-neutral-600 hover:bg-neutral-100 hover:text-neutral-900'
            }`}
          >
            <Icon className="h-3.5 w-3.5" />
            <span>{label}</span>
          </Link>
        ))}
      </div>
      <span className="text-[11px] font-medium uppercase tracking-wider text-neutral-500">
        {roleLabel}
      </span>
    </div>
  );
}
