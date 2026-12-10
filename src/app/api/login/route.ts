import { NextRequest, NextResponse } from 'next/server'
import { verifyPassword, createSession, setSessionCookie, getAuthConfig } from '@/lib/auth'

export async function POST(request: NextRequest) {
  try {
    const { password, rememberMe = true } = await request.json()

    if (!password || typeof password !== 'string') {
      return NextResponse.json(
        { success: false, error: 'Contraseña requerida' },
        { status: 400 }
      )
    }

    const isValid = await verifyPassword(password)

    if (!isValid) {
      return NextResponse.json(
        { success: false, error: 'Contraseña incorrecta' },
        { status: 401 }
      )
    }

    const token = await createSession(rememberMe)
    await setSessionCookie(token, rememberMe)

    const config = getAuthConfig()

    return NextResponse.json({
      success: true,
      message: 'Sesión iniciada correctamente',
      firstLogin: !config.hasCustomPassword,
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