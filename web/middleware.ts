import { NextResponse } from 'next/server'
import type { NextRequest } from 'next/server'

export function middleware(req: NextRequest) {
  // Allow all routes during development. Add auth logic later.
  return NextResponse.next()
}

export const config = {
  matcher: ['/admin/:path*'],
}
