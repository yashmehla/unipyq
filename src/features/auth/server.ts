import { cache } from 'react';
import { redirect } from 'next/navigation';
import { createClient } from '@/lib/supabase/server';
import { createAdminClient } from '@/lib/supabase/admin';
import type { Profile, UserRoleRow } from '@/types/database';
import {
  hasAdminRole,
  hasAdminConsoleRole,
  hasModeratorOrAdminRole,
  getActiveCrScopes,
  getActiveInstituteAdminScopes,
} from './permissions';

export const getAuthSession = cache(async () => {
  if (
    !process.env.NEXT_PUBLIC_SUPABASE_URL ||
    !process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY
  ) {
    return { user: null, profile: null, roles: [] as UserRoleRow[] };
  }

  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) {
    return { user: null, profile: null, roles: [] as UserRoleRow[] };
  }

  const roleClient = process.env.SUPABASE_SERVICE_ROLE_KEY
    ? createAdminClient()
    : supabase;

  const [{ data: profile }, { data: roles }] = await Promise.all([
    supabase.from('profiles').select('*').eq('id', user.id).maybeSingle(),
    roleClient.from('user_roles').select('*').eq('user_id', user.id),
  ]);

  return {
    user,
    profile: (profile as Profile | null) ?? null,
    roles: ((roles as UserRoleRow[] | null) ?? []),
  };
});

export async function requireUser() {
  const session = await getAuthSession();
  if (!session.user) {
    redirect('/test/login');
  }
  return session;
}

export async function requireCrOrModerator() {
  const session = await requireUser();
  const isMod = hasModeratorOrAdminRole(session.roles);
  const crScopes = getActiveCrScopes(session.roles);
  if (!isMod && crScopes.length === 0) {
    redirect('/test');
  }
  return { ...session, isMod, crScopes };
}

export async function requireModeratorOrAdmin() {
  const session = await requireUser();
  if (!hasModeratorOrAdminRole(session.roles)) {
    redirect('/test');
  }
  return session;
}

export async function requireAdmin() {
  const session = await requireUser();
  if (!hasAdminRole(session.roles)) {
    redirect('/test');
  }
  return session;
}

export async function requireAdminConsole() {
  const session = await requireUser();
  if (!hasAdminConsoleRole(session.roles)) {
    redirect('/test');
  }
  return {
    ...session,
    isSuperAdmin: hasAdminRole(session.roles),
    instituteAdminScopes: getActiveInstituteAdminScopes(session.roles),
  };
}
