import { NextResponse } from 'next/server'
import type { NextRequest } from 'next/server'
import { verifySession } from '@/lib/auth'

const PUBLIC_PATHS = ['/login', '/api/login', '/api/session', '/api/logout']
const STATIC_PATHS = ['/_next', '/favicon.ico', '/pdf.worker.min.mjs', '/robots.txt', '/sitemap.xml']

export async function middleware(request: NextRequest) {
  const { pathname } = request.nextUrl

  // Allow static files and public paths
  if (
    STATIC_PATHS.some((path) => pathname.startsWith(path)) ||
    PUBLIC_PATHS.includes(pathname)
  ) {
    return NextResponse.next()
  }

  // Check session
  const token = request.cookies.get('tintaroja_session')?.value
  const session = await verifySession(token)

  if (!session?.authenticated) {
    // Redirect to login with return URL
    const loginUrl = new URL('/login', request.url)
    loginUrl.searchParams.set('redirect', pathname)
    return NextResponse.redirect(loginUrl)
  }

  return NextResponse.next()
}

export const config = {
  matcher: [
    /*
     * Match all request paths except for the ones starting with:
     * - _next/static (static files)
     * - _next/image (image optimization files)
     * - favicon.ico (favicon file)
     * - public files (public folder)
     */
    '/((?!_next/static|_next/image|favicon.ico|.*\\.png$|.*\\.jpg$|.*\\.svg$|.*\\.ico$|robots.txt|sitemap.xml).*)',
  ],
}