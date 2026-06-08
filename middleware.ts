import { NextResponse } from 'next/server'
import type { NextRequest } from 'next/server'

export function middleware(req: NextRequest) {
  const { pathname } = req.nextUrl

  // Only intercept admin routes
  if (!pathname.startsWith('/admin')) return NextResponse.next()

  // Expect a `user_role` cookie set by your auth layer (e.g., Supabase JWT processing)
  const userRole = req.cookies.get('user_role')?.value ?? ''

  if (userRole !== 'admin') {
    const url = req.nextUrl.clone()
    url.pathname = '/login'
    return NextResponse.redirect(url)
  }

  return NextResponse.next()
}

export const config = {
  matcher: ['/admin/:path*'],
}
