import { SignJWT, jwtVerify } from 'jose'
import { cookies } from 'next/headers'

// Defaults used only when the env vars are not defined (local development).
// Real credentials must live in .env.local or in the deployment env vars.
const DEFAULT_USERNAME = 'alejandro_mesa'
const DEFAULT_PASSWORD = 'tintaroja2026'

const SECRET_KEY = process.env.AUTH_SECRET || 'dev-secret-change-in-production-min-32-chars-long'
const USERNAME = process.env.APP_USERNAME || DEFAULT_USERNAME
const PASSWORD = process.env.APP_PASSWORD || DEFAULT_PASSWORD
const TOKEN_NAME = 'tintaroja_session'

// Expiry times
const REMEMBER_ME_EXPIRY = '30d'  // 30 days when "Remember me" is checked
const SESSION_EXPIRY = '24h'      // 24 hours when not checked (session-like)

const secret = new TextEncoder().encode(SECRET_KEY)

export interface SessionPayload {
  authenticated: boolean
  iat: number
  exp: number
}

export async function verifyCredentials(username: string, password: string): Promise<boolean> {
  if (typeof username !== 'string' || typeof password !== 'string') return false
  return username.trim() === USERNAME && password === PASSWORD
}

export async function createSession(rememberMe: boolean): Promise<string> {
  const expiry = rememberMe ? REMEMBER_ME_EXPIRY : SESSION_EXPIRY
  const token = await new SignJWT({ authenticated: true })
    .setProtectedHeader({ alg: 'HS256' })
    .setIssuedAt()
    .setExpirationTime(expiry)
    .sign(secret)
  return token
}

export async function verifySession(token: string | undefined): Promise<SessionPayload | null> {
  if (!token) return null
  try {
    const { payload } = await jwtVerify(token, secret)
    return payload as unknown as SessionPayload
  } catch {
    return null
  }
}

export async function getSession(): Promise<SessionPayload | null> {
  const cookieStore = await cookies()
  const token = cookieStore.get(TOKEN_NAME)?.value
  return verifySession(token)
}

export async function setSessionCookie(token: string, rememberMe: boolean) {
  const cookieStore = await cookies()
  const maxAge = rememberMe 
    ? 60 * 60 * 24 * 30  // 30 days
    : 60 * 60 * 24       // 24 hours
  
  cookieStore.set(TOKEN_NAME, token, {
    httpOnly: true,
    secure: process.env.NODE_ENV === 'production',
    sameSite: 'lax',
    maxAge,
    path: '/',
  })
}

export async function clearSessionCookie() {
  const cookieStore = await cookies()
  cookieStore.delete(TOKEN_NAME)
}

export function getAuthConfig() {
  return {
    // Never expose credentials from this helper: it is only used to decide
    // whether the app is running with its own env-provided credentials.
    hasCustomCredentials: USERNAME !== DEFAULT_USERNAME || PASSWORD !== DEFAULT_PASSWORD,
  }
}