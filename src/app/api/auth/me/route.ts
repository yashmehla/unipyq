import { NextResponse } from 'next/server';
import { getAuthSession } from '@/features/auth/server';
import {
  getActiveCrScopes,
  hasAdminConsoleRole,
  hasAdminRole,
  hasModeratorOrAdminRole,
} from '@/features/auth/permissions';

export async function GET() {
  try {
    const { user, roles } = await getAuthSession();
    if (!user) {
      return NextResponse.json(
        {
          signedIn: false,
          isSuperAdmin: false,
          isAdmin: false,
          isMod: false,
          isCr: false,
          manageHref: null,
        },
        { headers: { 'Cache-Control': 'private, no-store' } }
      );
    }

    const isSuperAdmin = hasAdminRole(roles);
    const isAdmin = hasAdminConsoleRole(roles);
    const isMod = hasModeratorOrAdminRole(roles);
    const isCr = getActiveCrScopes(roles).length > 0;
    const manageHref = isAdmin
      ? '/test/admin'
      : isMod
        ? '/test/moderation'
        : isCr
          ? '/test/upload'
          : null;

    return NextResponse.json(
      {
        signedIn: true,
        isSuperAdmin,
        isAdmin,
        isMod,
        isCr,
        manageHref,
      },
      { headers: { 'Cache-Control': 'private, no-store' } }
    );
  } catch {
    return NextResponse.json(
      {
        signedIn: false,
        isSuperAdmin: false,
        isAdmin: false,
        isMod: false,
        isCr: false,
        manageHref: null,
      },
      { headers: { 'Cache-Control': 'private, no-store' } }
    );
  }
}
