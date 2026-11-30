import { NextResponse } from 'next/server.js';
import type { NextRequest } from 'next/server';

export function proxy(request: NextRequest) {
  const url = request.nextUrl;
  let pathname = url.pathname;
  try {
    pathname = decodeURIComponent(pathname);
  } catch {
    // Malformed percent-encoding cannot hide a query delimiter; fall through with the raw path.
  }
  // A bare trailing '?' is normalized away by the URL parser before middleware runs, so it cannot
  // be distinguished here. Known non-issue: same body, same cache key as the unqueried path.
  if (url.search !== '' || pathname.includes('?')) {
    return new NextResponse('bad request', { status: 400 });
  }
  return NextResponse.next();
}

export const config = { matcher: '/data/:path*' };
