'use client'

import { useState, useEffect, useRef } from 'react'
import { motion, AnimatePresence } from 'motion/react'
import { X, Download, Smartphone, Share2, Info, CheckCircle } from 'lucide-react'
import { clsx } from 'clsx'
import { Button } from './Button'

interface BeforeInstallPromptEvent extends Event {
  readonly platforms: string[]
  readonly userChoice: Promise<{ outcome: 'accepted' | 'dismissed' }>
  prompt(): Promise<void>
}

export function InstallPrompt() {
  const [deferredPrompt, setDeferredPrompt] = useState<BeforeInstallPromptEvent | null>(null)
  const [showPrompt, setShowPrompt] = useState(false)
  const [isInstalled, setIsInstalled] = useState(false)
  const [isIOS, setIsIOS] = useState(false)
  const dismissedRef = useRef(false)

  useEffect(() => {
    // Check if already installed
    const isStandalone = window.matchMedia('(display-mode: standalone)').matches
    const isIOSStandalone = (window.navigator as Navigator & { standalone?: boolean }).standalone === true
    
    if (isStandalone || isIOSStandalone) {
      setIsInstalled(true)
      return
    }

    // Check if user previously dismissed
    const dismissed = localStorage.getItem('tintaroja-install-dismissed')
    if (dismissed) {
      dismissedRef.current = true
      return
    }

    // Detect iOS
    const iOS = /iPad|iPhone|iPod/.test(navigator.userAgent) && !(window as Window & { MSStream?: unknown }).MSStream
    setIsIOS(iOS)

    // Listen for beforeinstallprompt event (Android/Chrome)
    const handleBeforeInstallPrompt = (e: Event) => {
      e.preventDefault()
      setDeferredPrompt(e as BeforeInstallPromptEvent)
      // Show prompt after a delay to not interrupt first visit
      setTimeout(() => setShowPrompt(true), 5000)
    }

    // Listen for appinstalled event
    const handleAppInstalled = () => {
      setIsInstalled(true)
      setShowPrompt(false)
      localStorage.setItem('tintaroja-install-dismissed', 'true')
    }

    window.addEventListener('beforeinstallprompt', handleBeforeInstallPrompt)
    window.addEventListener('appinstalled', handleAppInstalled)

    return () => {
      window.removeEventListener('beforeinstallprompt', handleBeforeInstallPrompt)
      window.removeEventListener('appinstalled', handleAppInstalled)
    }
  }, [])

  const handleInstall = async () => {
    if (deferredPrompt) {
      await deferredPrompt.prompt()
      const { outcome } = await deferredPrompt.userChoice
      if (outcome === 'accepted') {
        setShowPrompt(false)
      }
      setDeferredPrompt(null)
    }
  }

  const handleDismiss = () => {
    setShowPrompt(false)
    dismissedRef.current = true
    localStorage.setItem('tintaroja-install-dismissed', 'true')
  }

  const handleDontShowAgain = () => {
    handleDismiss()
  }

  if (isInstalled || dismissedRef.current || !showPrompt) {
    return null
  }

  return (
    <AnimatePresence>
      <motion.div
        className={clsx(
          'fixed bottom-4 left-4 right-4 md:bottom-6 md:left-auto md:right-6 md:w-96 z-50',
          isIOS ? 'bottom-20' : 'bottom-4'
        )}
        initial={{ opacity: 0, y: 20, scale: 0.95 }}
        animate={{ opacity: 1, y: 0, scale: 1 }}
        exit={{ opacity: 0, y: 20, scale: 0.95 }}
        transition={{ type: 'spring', stiffness: 300, damping: 30 }}
      >
        <div className="card p-4 shadow-2xl border-light-primary/30 dark:border-dark-primary/30">
          <div className="flex items-start gap-3">
            <div className={clsx(
              'flex-shrink-0 w-10 h-10 rounded-xl flex items-center justify-center',
              isIOS ? 'bg-light-accent/10 dark:bg-dark-accent/10' : 'bg-light-primary/10 dark:bg-dark-primary/10'
            )}>
              {isIOS ? (
                <Share2 className={clsx('w-5 h-5', 'text-light-accent dark:text-dark-accent')} />
              ) : (
                <Download className={clsx('w-5 h-5', 'text-light-primary dark:text-dark-primary')} />
              )}
            </div>
            
            <div className="flex-1 min-w-0">
              <h4 className="font-semibold text-light-text dark:text-dark-text">
                {isIOS ? 'Instalar en iOS' : 'Instalar TintaRoja'}
              </h4>
              <p className="text-sm text-light-text-secondary dark:text-dark-text-secondary mt-1">
                {isIOS 
                  ? 'Toca "Compartir" y luego "Añadir a pantalla de inicio" para usar la app sin navegador.'
                  : 'Añade TintaRoja a tu pantalla de inicio para acceso rápido y modo offline.'
                }
              </p>
            </div>

            <button
              onClick={handleDismiss}
              className="flex-shrink-0 text-light-text-secondary dark:text-dark-text-secondary hover:text-light-text dark:hover:text-dark-text transition-colors p-1"
              aria-label="Cerrar"
            >
              <X className="w-5 h-5" />
            </button>
          </div>

          {!isIOS && deferredPrompt && (
            <div className="mt-3 flex gap-2">
              <Button size="sm" onClick={handleInstall} className="flex-1">
                <Smartphone className="w-4 h-4" />
                Instalar
              </Button>
              <Button size="sm" variant="ghost" onClick={handleDismiss} className="flex-1">
                Ahora no
              </Button>
            </div>
          )}

          {isIOS && (
            <div className="mt-3 p-3 bg-light-background dark:bg-dark-background rounded-xl border border-light-surface-border dark:border-dark-surface-border">
              <div className="flex items-center gap-2 text-sm text-light-text-secondary dark:text-dark-text-secondary">
                <Info className="w-4 h-4 flex-shrink-0 text-light-accent dark:text-dark-accent" />
                <span>En Safari: <kbd className="px-1.5 py-0.5 bg-light-surface dark:bg-dark-surface rounded text-xs font-mono">Compartir</kbd> → <kbd className="px-1.5 py-0.5 bg-light-surface dark:bg-dark-surface rounded text-xs font-mono">Añadir a pantalla de inicio</kbd></span>
              </div>
            </div>
          )}

          <div className="mt-3 pt-3 border-t border-light-surface-border dark:border-dark-surface-border flex items-center justify-between text-xs text-light-text-secondary dark:text-dark-text-secondary">
            <label className="flex items-center gap-1.5 cursor-pointer">
              <input
                type="checkbox"
                onChange={(e) => e.target.checked && handleDontShowAgain()}
                className="h-3.5 w-3.5 rounded border-light-surface-border dark:border-dark-surface-border text-light-primary dark:text-dark-primary focus:ring-light-primary dark:focus:ring-dark-primary"
              />
              No volver a mostrar
            </label>
            <span className="flex items-center gap-1 text-light-accent dark:text-dark-accent">
              <CheckCircle className="w-3.5 h-3.5" />
              Funciona offline
            </span>
          </div>
        </div>
      </motion.div>
    </AnimatePresence>
  )
}