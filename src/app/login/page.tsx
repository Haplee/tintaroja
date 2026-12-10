'use client'

import { useState } from 'react'
import { useRouter, useSearchParams } from 'next/navigation'
import { Eye, EyeOff, Loader2, Shield, AlertCircle, Check } from 'lucide-react'
import { motion } from 'motion/react'
import { Suspense } from 'react'

function LoginForm() {
  const router = useRouter()
  const searchParams = useSearchParams()
  const redirect = searchParams.get('redirect') || '/'

  const [username, setUsername] = useState('')
  const [password, setPassword] = useState('')
  const [showPassword, setShowPassword] = useState(false)
  const [rememberMe, setRememberMe] = useState(true)
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [firstLogin, setFirstLogin] = useState(false)

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault()
    setError(null)
    setLoading(true)

    try {
      const res = await fetch('/api/login', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ username, password, rememberMe }),
      })

      const data = await res.json()

      if (!res.ok) {
        setError(data.error || 'Error al iniciar sesión')
        return
      }

      if (data.firstLogin) {
        setFirstLogin(true)
      }

      router.push(redirect)
      router.refresh()
    } catch {
      setError('Error de conexión. Inténtalo de nuevo.')
    } finally {
      setLoading(false)
    }
  }

  return (
    <div className="min-h-screen flex items-center justify-center p-4 bg-light-background dark:bg-dark-background relative overflow-hidden">
      {/* Background pattern */}
      <div className="absolute inset-0 bg-[url(&quot;data:image/svg+xml,%3Csvg width='60' height='60' viewBox='0 0 60 60' xmlns='http://www.w3.org/2000/svg'%3E%3Cpath d='M30 0L30 60' stroke='rgba(20,22,25,0.03)' stroke-width='1'/%3E%3C/svg%3E&quot;)] dark:bg-[url(&quot;data:image/svg+xml,%3Csvg width='60' height='60' viewBox='0 0 60 60' xmlns='http://www.w3.org/2000/svg'%3E%3Cpath d='M30 0L30 60' stroke='rgba(255,255,255,0.02)' stroke-width='1'/%3E%3C/svg%3E&quot;)]" />

      {/* Decorative elements */}
      <motion.div
        className="absolute top-20 right-10 w-64 h-64 rounded-full bg-light-primary/10 dark:bg-dark-primary/10 blur-3xl"
        animate={{ scale: [1, 1.1, 1], opacity: [0.3, 0.5, 0.3] }}
        transition={{ duration: 8, repeat: Infinity, ease: 'easeInOut' }}
      />
      <motion.div
        className="absolute bottom-20 left-10 w-64 h-64 rounded-full bg-light-accent/10 dark:bg-dark-accent/10 blur-3xl"
        animate={{ scale: [1, 1.1, 1], opacity: [0.2, 0.4, 0.2] }}
        transition={{ duration: 10, repeat: Infinity, ease: 'easeInOut', delay: 2 }}
      />

      <motion.div
        className="relative w-full max-w-md"
        initial={{ opacity: 0, y: 20 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.5 }}
      >
        {/* Logo/Brand */}
        <div className="text-center mb-8">
          <motion.div
            className="inline-flex items-center justify-center w-20 h-20 rounded-2xl bg-light-primary dark:bg-dark-primary mb-4"
            initial={{ scale: 0, rotate: -180 }}
            animate={{ scale: 1, rotate: 0 }}
            transition={{ duration: 0.6, delay: 0.2, type: 'spring', stiffness: 260, damping: 20 }}
          >
            <Shield className="w-10 h-10 text-white" />
          </motion.div>
          <h1 className="text-3xl font-bold text-light-text dark:text-dark-text font-display">
            TintaRoja
          </h1>
          <p className="text-light-text-secondary dark:text-dark-text-secondary mt-1">
            Acceso a tu banco de preguntas
          </p>
        </div>

        {/* First login warning */}
        {firstLogin && (
          <motion.div
            className="mb-6 p-4 bg-light-accent/10 dark:bg-dark-accent/10 border border-light-accent/30 dark:border-dark-accent/30 rounded-xl flex items-start gap-3"
            initial={{ opacity: 0, y: -10 }}
            animate={{ opacity: 1, y: 0 }}
          >
            <AlertCircle className="w-5 h-5 text-light-accent dark:text-dark-accent mt-0.5 flex-shrink-0" />
            <div className="text-sm text-light-text-secondary dark:text-dark-text-secondary">
              <strong className="text-light-text dark:text-dark-text">Primera vez:</strong>{' '}
              Estás usando las credenciales por defecto.{' '}
              Configura <code className="px-1.5 py-0.5 bg-light-surface dark:bg-dark-surface rounded text-xs font-mono">APP_USERNAME</code>,{' '}
              <code className="px-1.5 py-0.5 bg-light-surface dark:bg-dark-surface rounded text-xs font-mono">APP_PASSWORD</code> y{' '}
              <code className="px-1.5 py-0.5 bg-light-surface dark:bg-dark-surface rounded text-xs font-mono">AUTH_SECRET</code> en tus variables de entorno.
            </div>
          </motion.div>
        )}

        {/* Login Form */}
        <motion.form
          className="bg-light-surface dark:bg-dark-surface border border-light-surface-border dark:border-dark-surface-border rounded-2xl p-6 shadow-xl"
          onSubmit={handleSubmit}
          initial={{ opacity: 0, y: 20 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.5, delay: 0.3 }}
        >
          <div className="space-y-5">
            <div>
              <label htmlFor="username" className="block text-sm font-medium text-light-text dark:text-dark-text mb-2">
                Usuario
              </label>
              <input
                id="username"
                type="text"
                value={username}
                onChange={(e) => setUsername(e.target.value)}
                disabled={loading}
                className="w-full px-4 py-3 bg-light-background dark:bg-dark-background border border-light-surface-border dark:border-dark-surface-border rounded-xl text-light-text dark:text-dark-text placeholder-light-text-secondary dark:placeholder-dark-text-secondary focus:outline-none focus:ring-2 focus:ring-light-primary dark:focus:ring-dark-primary focus:border-transparent transition-all disabled:opacity-50"
                placeholder="Introduce tu usuario"
                autoComplete="username"
                autoCapitalize="none"
                autoCorrect="off"
                spellCheck={false}
                autoFocus
              />
            </div>

            <div>
              <label htmlFor="password" className="block text-sm font-medium text-light-text dark:text-dark-text mb-2">
                Contraseña
              </label>
              <div className="relative">
                <input
                  id="password"
                  type={showPassword ? 'text' : 'password'}
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  onKeyDown={(e) => e.key === 'Enter' && !loading && handleSubmit(e as unknown as React.FormEvent)}
                  disabled={loading}
                  className="w-full px-4 py-3 pr-12 bg-light-background dark:bg-dark-background border border-light-surface-border dark:border-dark-surface-border rounded-xl text-light-text dark:text-dark-text placeholder-light-text-secondary dark:placeholder-dark-text-secondary focus:outline-none focus:ring-2 focus:ring-light-primary dark:focus:ring-dark-primary focus:border-transparent transition-all disabled:opacity-50"
                  placeholder="Introduce tu contraseña"
                  autoComplete="current-password"
                />
                <button
                  type="button"
                  onClick={() => setShowPassword(!showPassword)}
                  className="absolute right-3 top-1/2 -translate-y-1/2 text-light-text-secondary dark:text-dark-text-secondary hover:text-light-primary dark:hover:text-dark-primary transition-colors"
                  aria-label={showPassword ? 'Ocultar contraseña' : 'Mostrar contraseña'}
                >
                  {showPassword ? <EyeOff className="w-5 h-5" /> : <Eye className="w-5 h-5" />}
                </button>
              </div>
            </div>

            {/* Remember me checkbox */}
            <div className="flex items-center justify-between">
              <label className="flex items-center gap-3 cursor-pointer">
                <div className="relative">
                  <input
                    type="checkbox"
                    id="rememberMe"
                    checked={rememberMe}
                    onChange={(e) => setRememberMe(e.target.checked)}
                    disabled={loading}
                    className="peer h-5 w-5 cursor-pointer appearance-none rounded-lg border-2 border-light-surface-border dark:border-dark-surface-border bg-light-background dark:bg-dark-background transition-all checked:bg-light-primary checked:border-light-primary checked:dark:bg-dark-primary checked:dark:border-dark-primary focus:outline-none focus:ring-2 focus:ring-light-primary/30 dark:focus:ring-dark-primary/30 disabled:opacity-50"
                  />
                  <Check className="absolute top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 w-3.5 h-3.5 text-white opacity-0 peer-checked:opacity-100 transition-opacity pointer-events-none" />
                </div>
                <span className="text-sm text-light-text-secondary dark:text-dark-text-secondary">
                  Recuérdame (30 días)
                </span>
              </label>
              <span className="text-xs text-light-text-secondary dark:text-dark-text-secondary">
                {rememberMe ? 'Sesión larga' : '24 horas'}
              </span>
            </div>

            {error && (
              <motion.div
                className="flex items-center gap-2 p-3 bg-light-error-bg dark:bg-dark-error-bg border border-light-error/30 dark:border-dark-error/30 rounded-xl text-light-error dark:text-dark-error text-sm"
                initial={{ opacity: 0, x: -10 }}
                animate={{ opacity: 1, x: 0 }}
                exit={{ opacity: 0, x: 10 }}
              >
                <AlertCircle className="w-4 h-4 flex-shrink-0" />
                <span>{error}</span>
              </motion.div>
            )}

            <button
              type="submit"
              disabled={loading || !username || !password}
              className="w-full py-3 px-4 bg-light-primary dark:bg-dark-primary hover:bg-light-primary-hover dark:hover:bg-dark-primary-hover text-white font-semibold rounded-xl transition-colors disabled:opacity-50 disabled:cursor-not-allowed flex items-center justify-center gap-2"
            >
              {loading ? (
                <>
                  <Loader2 className="w-5 h-5 animate-spin" />
                  <span>Iniciando sesión...</span>
                </>
              ) : (
                'Entrar en TintaRoja'
              )}
            </button>
          </div>
        </motion.form>

        <p className="text-center text-xs text-light-text-secondary dark:text-dark-text-secondary mt-6">
          Cookie <code className="px-1.5 py-0.5 bg-light-surface dark:bg-dark-surface rounded text-xs font-mono">HttpOnly</code>{' '}
          segura, <code className="px-1.5 py-0.5 bg-light-surface dark:bg-dark-surface rounded text-xs font-mono">SameSite=Lax</code>.
        </p>
      </motion.div>
    </div>
  )
}

export default function LoginPage() {
  return (
    <Suspense fallback={<div className="min-h-screen flex items-center justify-center bg-light-background dark:bg-dark-background">
      <div className="animate-pulse text-light-primary dark:text-dark-primary">Cargando...</div>
    </div>}>
      <LoginForm />
    </Suspense>
  )
}