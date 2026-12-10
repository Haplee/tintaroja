'use client'

import { ReactNode, useState, useEffect } from 'react'
import Link from 'next/link'
import { usePathname } from 'next/navigation'
import { Home, FileText, Play, Settings, Menu, X, Sun, Moon, Monitor, BookOpen, Zap } from 'lucide-react'
import { motion, AnimatePresence } from 'motion/react'
import { clsx } from 'clsx'
import { LogoutButton } from '@/components/ui/LogoutButton'
import { Button } from '@/components/ui/Button'
import { InstallPrompt } from '@/components/ui/InstallPrompt'

const navigation = [
  { name: 'Inicio', href: '/', icon: Home },
  { name: 'Importar PDFs', href: '/importar', icon: FileText },
  { name: 'Realizar Test', href: '/test', icon: Play },
  { name: 'Banco de Preguntas', href: '/banco', icon: BookOpen },
  { name: 'Ajustes', href: '/ajustes', icon: Settings },
]

export function MainLayout({ children }: { children: ReactNode }) {
  const pathname = usePathname()
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false)
  const [theme, setTheme] = useState<'light' | 'dark' | 'system'>('system')
  const [mounted, setMounted] = useState(false)

  useEffect(() => {
    setMounted(true)
    // Read theme from localStorage
    const stored = localStorage.getItem('tintaroja-theme') as 'light' | 'dark' | 'system' | null
    if (stored) {
      setTheme(stored)
    }
  }, [])

  useEffect(() => {
    if (!mounted) return
    const root = document.documentElement
    root.classList.remove('light', 'dark')
    if (theme === 'system') {
      const prefersDark = window.matchMedia('(prefers-color-scheme: dark)').matches
      root.classList.add(prefersDark ? 'dark' : 'light')
    } else {
      root.classList.add(theme)
    }
    localStorage.setItem('tintaroja-theme', theme)
  }, [theme, mounted])

  const toggleTheme = () => {
    const themes: ('light' | 'dark' | 'system')[] = ['light', 'dark', 'system']
    const currentIndex = themes.indexOf(theme)
    const nextTheme = themes[(currentIndex + 1) % themes.length]
    setTheme(nextTheme)
  }

  const getThemeIcon = () => {
    if (theme === 'light') return <Sun className="w-5 h-5" />
    if (theme === 'dark') return <Moon className="w-5 h-5" />
    return <Monitor className="w-5 h-5" />
  }

  const getThemeLabel = () => {
    if (theme === 'light') return 'Claro'
    if (theme === 'dark') return 'Oscuro'
    return 'Sistema'
  }

  if (!mounted) {
    return (
      <div className="min-h-screen bg-light-background dark:bg-dark-background">
        {children}
      </div>
    )
  }

  return (
    <div className="min-h-screen bg-light-background dark:bg-dark-background flex flex-col">
      {/* Top Navigation */}
      <header className="sticky top-0 z-50 w-full bg-light-surface/80 dark:bg-dark-surface/80 backdrop-blur-md border-b border-light-surface-border dark:border-dark-surface-border">
        <nav className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8" aria-label="Navegación principal">
          <div className="flex h-16 items-center justify-between">
            {/* Logo & Desktop Nav */}
            <div className="flex items-center gap-8">
              <Link href="/" className="flex items-center gap-2" aria-label="TintaRoja - Inicio">
                <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-light-primary dark:bg-dark-primary">
                  <Zap className="w-5 h-5 text-white" />
                </div>
                <span className="font-display font-bold text-xl text-light-text dark:text-dark-text hidden sm:block">
                  TintaRoja
                </span>
              </Link>

              {/* Desktop Navigation Links */}
              <div className="hidden md:flex md:items-center md:gap-1">
                {navigation.map((item) => {
                  const isActive = pathname === item.href || (item.href !== '/' && pathname.startsWith(item.href))
                  return (
                    <Link
                      key={item.name}
                      href={item.href}
                      className={clsx(
                        'flex items-center gap-2 px-3 py-2 rounded-xl text-sm font-medium transition-all',
                        isActive
                          ? 'bg-light-primary/10 dark:bg-dark-primary/10 text-light-primary dark:text-dark-primary'
                          : 'text-light-text-secondary dark:text-dark-text-secondary hover:text-light-text dark:hover:text-dark-text hover:bg-light-surface-border/50 dark:hover:bg-dark-surface-border/50'
                      )}
                      aria-current={isActive ? 'page' : undefined}
                    >
                      <item.icon className="w-4 h-4" aria-hidden="true" />
                      {item.name}
                    </Link>
                  )
                })}
              </div>
            </div>

            {/* Right side: Theme toggle + Logout + Mobile menu */}
            <div className="flex items-center gap-2">
              {/* Theme Toggle */}
              <Button
                variant="ghost"
                size="sm"
                onClick={toggleTheme}
                aria-label={`Tema actual: ${getThemeLabel()}. Click para cambiar.`}
                className="relative"
              >
                {getThemeIcon()}
                <span className="hidden sm:inline-block text-sm font-medium text-light-text-secondary dark:text-dark-text-secondary ml-1">
                  {getThemeLabel()}
                </span>
                {/* Dropdown indicator */}
                <span className="hidden sm:inline-block w-1.5 h-1.5 rounded-full ml-1.5 mt-0.5
                  {theme === 'light' ? 'bg-light-primary' : theme === 'dark' ? 'bg-dark-sunset' : 'bg-light-accent'}">
                </span>
              </Button>

              {/* Logout Button */}
              <LogoutButton />

              {/* Mobile Menu Button */}
              <Button
                variant="ghost"
                size="sm"
                className="md:hidden"
                onClick={() => setMobileMenuOpen(!mobileMenuOpen)}
                aria-expanded={mobileMenuOpen}
                aria-controls="mobile-menu"
                aria-label={mobileMenuOpen ? 'Cerrar menú' : 'Abrir menú'}
              >
                {mobileMenuOpen ? <X className="w-5 h-5" /> : <Menu className="w-5 h-5" />}
              </Button>
            </div>
          </div>

          {/* Mobile Navigation */}
          <AnimatePresence>
            {mobileMenuOpen && (
              <motion.div
                id="mobile-menu"
                className="md:hidden py-4 border-t border-light-surface-border dark:border-dark-surface-border"
                initial={{ opacity: 0, height: 0 }}
                animate={{ opacity: 1, height: 'auto' }}
                exit={{ opacity: 0, height: 0 }}
              >
                <div className="flex flex-col gap-1">
                  {navigation.map((item) => {
                    const isActive = pathname === item.href || (item.href !== '/' && pathname.startsWith(item.href))
                    return (
                      <Link
                        key={item.name}
                        href={item.href}
                        onClick={() => setMobileMenuOpen(false)}
                        className={clsx(
                          'flex items-center gap-3 px-3 py-3 rounded-xl text-base font-medium transition-all',
                          isActive
                            ? 'bg-light-primary/10 dark:bg-dark-primary/10 text-light-primary dark:text-dark-primary'
                            : 'text-light-text-secondary dark:text-dark-text-secondary hover:text-light-text dark:hover:text-dark-text hover:bg-light-surface-border/50 dark:hover:bg-dark-surface-border/50'
                        )}
                        aria-current={isActive ? 'page' : undefined}
                      >
                        <item.icon className="w-5 h-5" aria-hidden="true" />
                        {item.name}
                      </Link>
                    )
                  })}
                </div>
              </motion.div>
            )}
          </AnimatePresence>
        </nav>
      </header>

      {/* Main Content */}
      <main className="flex-1 mx-auto max-w-7xl w-full px-4 sm:px-6 lg:px-8 py-6 sm:py-8">
        {children}
      </main>

      {/* Footer */}
      <footer className="border-t border-light-surface-border dark:border-dark-surface-border py-4">
        <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8 text-center text-xs text-light-text-secondary dark:text-dark-text-secondary">
          TintaRoja — Banco de preguntas para opositores. Hecho con ❤️ para Sevilla FC.
        </div>
      </footer>

      {/* PWA Install Prompt */}
      <InstallPrompt />
    </div>
  )
}