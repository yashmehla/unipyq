import { NextResponse } from 'next/server';
import { getAuthSession } from '@/features/auth/server';
import {
  getActiveCrScopes,
  hasAdminConsoleRole,
  hasModeratorOrAdminRole,
} from '@/features/auth/permissions';

export async function GET() {
  try {
    const { user, roles } = await getAuthSession();
    if (!user) {
      return NextResponse.json(
        { signedIn: false, isAdmin: false, isMod: false, isCr: false },
        { headers: { 'Cache-Control': 'private, no-store' } }
      );
    }
    return NextResponse.json(
      {
        signedIn: true,
        isAdmin: hasAdminConsoleRole(roles),
        isMod: hasModeratorOrAdminRole(roles),
        isCr: getActiveCrScopes(roles).length > 0,
      },
      { headers: { 'Cache-Control': 'private, no-store' } }
    );
  } catch {
    return NextResponse.json(
      { signedIn: false, isAdmin: false, isMod: false, isCr: false },
      { headers: { 'Cache-Control': 'private, no-store' } }
    );
  }
}
