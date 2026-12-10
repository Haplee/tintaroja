'use client'

import { useState } from 'react'
import { LogOut, Loader2 } from 'lucide-react'
import { Button } from './Button'
import { motion } from 'motion/react'

export function LogoutButton({ className = '' }: { className?: string }) {
  const [loading, setLoading] = useState(false)

  const handleLogout = async () => {
    setLoading(true)
    try {
      await fetch('/api/logout', { method: 'POST' })
      // Force page reload to clear any client-side state and redirect to login
      window.location.href = '/login'
    } catch {
      // Even if request fails, redirect to login
      window.location.href = '/login'
    } finally {
      setLoading(false)
    }
  }

  return (
    <Button
      variant="ghost"
      size="sm"
      loading={loading}
      onClick={handleLogout}
      className={className}
      aria-label="Cerrar sesión"
    >
      <LogOut className="w-4 h-4" />
      <span className="hidden sm:inline">Cerrar sesión</span>
    </Button>
  )
}