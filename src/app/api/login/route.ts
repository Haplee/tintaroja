import { NextRequest, NextResponse } from 'next/server'
import { verifyCredentials, createSession, setSessionCookie, getAuthConfig } from '@/lib/auth'

export async function POST(request: NextRequest) {
  try {
    const { username, password, rememberMe = true } = await request.json()

    if (!username || typeof username !== 'string') {
      return NextResponse.json(
        { success: false, error: 'Usuario requerido' },
        { status: 400 }
      )
    }

    if (!password || typeof password !== 'string') {
      return NextResponse.json(
        { success: false, error: 'Contraseña requerida' },
        { status: 400 }
      )
    }

    const isValid = await verifyCredentials(username, password)

    if (!isValid) {
      return NextResponse.json(
        { success: false, error: 'Usuario o contraseña incorrectos' },
        { status: 401 }
      )
    }

    const token = await createSession(rememberMe)
    await setSessionCookie(token, rememberMe)

    const config = getAuthConfig()

    return NextResponse.json({
      success: true,
      message: 'Sesión iniciada correctamente',
      firstLogin: !config.hasCustomCredentials,
      rememberMe,
    })
  } catch (error) {
    console.error('Login error:', error)
    return NextResponse.json(
      { success: false, error: 'Error interno del servidor' },
      { status: 500 }
    )
  }
}