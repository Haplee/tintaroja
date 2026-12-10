import { NextResponse } from 'next/server'
import { getSession, getAuthConfig } from '@/lib/auth'

export async function GET() {
  const session = await getSession()
  const config = getAuthConfig()

  if (!session?.authenticated) {
    return NextResponse.json(
      { authenticated: false, firstLogin: !config.hasCustomCredentials },
      { status: 401 }
    )
  }

  return NextResponse.json({ authenticated: true, firstLogin: !config.hasCustomCredentials })
}