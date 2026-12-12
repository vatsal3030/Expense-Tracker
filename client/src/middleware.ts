import { NextResponse } from 'next/server';
import type { NextRequest } from 'next/server';

/**
 * High-Performance Edge Auth Middleware for Owino / FairShare
 * Intercepts unauthorized attempts to access protected routes with instant (0ms) server-side redirect,
 * eliminating blank screens, client layout flashes, and unauthenticated page hydration.
 */

// Routes that strictly require authentication
const PROTECTED_PREFIXES = [
  '/dashboard',
  '/expenses',
  '/settlements',
  '/reports',
  '/spending',
  '/budgets',
  '/recurring',
  '/activity',
  '/friends',
  '/settings',
  '/pulse',
  '/fairscore',
  '/analytics',
  '/onboarding',
];

// Auth routes (redirect to /dashboard if already signed in)
const AUTH_ROUTES = ['/auth/login', '/auth/signup', '/auth/forgot-password', '/auth/reset-password'];

export function middleware(request: NextRequest) {
  const { pathname } = request.nextUrl;

  // 1. Check for Supabase session token across all standard cookie variants
  const hasToken =
    request.cookies.has('sb-auth-token') ||
    request.cookies.has('sb-access-token') ||
    Array.from(request.cookies.getAll()).some(
      (c) => c.name.startsWith('sb-') && (c.name.includes('-auth-token') || c.name.includes('access_token'))
    );

  // 2. Allow public group invite previews (/groups/public/*) & join pages (/groups/join/*)
  if (pathname.startsWith('/groups/public') || pathname.startsWith('/groups/join')) {
    return NextResponse.next();
  }

  // 3. Handle /groups route protection
  const isGroupRoute = pathname === '/groups' || pathname.startsWith('/groups/');
  const isProtected = isGroupRoute || PROTECTED_PREFIXES.some((prefix) => pathname === prefix || pathname.startsWith(`${prefix}/`));

  // 4. Redirect unauthenticated users immediately to login with return redirect parameter
  if (isProtected && !hasToken) {
    const loginUrl = new URL('/auth/login', request.url);
    loginUrl.searchParams.set('redirect', pathname);
    return NextResponse.redirect(loginUrl);
  }

  // 5. If user is already authenticated and visits login/signup, redirect to dashboard
  if (hasToken && AUTH_ROUTES.some((route) => pathname === route || pathname.startsWith(`${route}/`))) {
    return NextResponse.redirect(new URL('/dashboard', request.url));
  }

  return NextResponse.next();
}

export const config = {
  matcher: [
    /*
     * Match all request paths except for:
     * - _next/static (static files)
     * - _next/image (image optimization files)
     * - favicon.ico, favicon.svg, icon.svg, manifest.json
     * - Static asset directories: icons/, images/, public files (.png, .jpg, .svg)
     */
    '/((?!_next/static|_next/image|favicon\\.ico|favicon\\.svg|icon\\.svg|manifest\\.json|robots\\.txt|icons/|.*\\.(?:svg|png|jpg|jpeg|gif|webp|woff|woff2|ttf|ico)$).*)',
  ],
};
