'use client'

import { useEffect, useState } from 'react'
import { motion } from 'motion/react'
import { Palette, Sun, Moon, Monitor, Database, FileJson, Trash2, LogOut, FolderPlus, Plus } from 'lucide-react'
import { clsx } from 'clsx'
import { MainLayout } from '@/components/layout/MainLayout'
import { Button } from '@/components/ui/Button'
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from '@/components/ui/Card'
import { Input } from '@/components/ui/Input'
import { useSettings, useBlocks, useStats } from '@/hooks/useData'
import { exportAllData, importAllData, clearAllData } from '@/lib/db'
import { BLOCK_COLORS } from '@/types'

export default function AjustesPage() {
  const { settings, updateSetting } = useSettings()
  const { blocks, loading: blocksLoading, createBlock, removeBlock } = useBlocks()
  const { stats } = useStats()
  
  const [theme, setTheme] = useState<'light' | 'dark' | 'system'>('system')
  const [newBlockName, setNewBlockName] = useState('')
  const [newBlockColor, setNewBlockColor] = useState<string>(BLOCK_COLORS[0])

  useEffect(() => {
    const storedTheme = settings.theme as string | undefined
    if (storedTheme === 'light' || storedTheme === 'dark' || storedTheme === 'system') {
      setTheme(storedTheme)
    }
  }, [settings.theme])

  const handleCreateBlock = async () => {
    const name = newBlockName.trim()
    if (!name) return
    await createBlock({ name, color: newBlockColor, order: blocks.length })
    setNewBlockName('')
  }

  const handleDeleteBlock = async (id: number, name: string) => {
    const confirmed = window.confirm(
      `¿Eliminar el bloque "${name}"? Las preguntas asociadas quedarán sin bloque.`
    )
    if (!confirmed) return
    await removeBlock(id)
  }
  
  const handleThemeChange = async (newTheme: 'light' | 'dark' | 'system') => {
    setTheme(newTheme)
    await updateSetting('theme', newTheme)
    const root = document.documentElement
    root.classList.remove('light', 'dark')
    if (newTheme === 'system') {
      const prefersDark = window.matchMedia('(prefers-color-scheme: dark)').matches
      root.classList.add(prefersDark ? 'dark' : 'light')
    } else {
      root.classList.add(newTheme)
    }
    localStorage.setItem('tintaroja-theme', newTheme)
  }

  const handleExport = async () => {
    const json = await exportAllData()
    const blob = new Blob([json], { type: 'application/json' })
    const url = URL.createObjectURL(blob)
    const a = document.createElement('a')
    a.href = url
    a.download = `tintaroja-backup-${new Date().toISOString().split('T')[0]}.json`
    a.click()
    URL.revokeObjectURL(url)
  }

  const handleImport = async (file: File) => {
    const text = await file.text()
    await importAllData(text)
    window.location.reload()
  }

  const handleClearAll = async () => {
    if (!confirm('¿Estás seguro? Esto eliminará TODOS los datos.')) return
    if (!confirm('Última confirmación: ¿Borrar todo definitivamente?')) return
    await clearAllData()
    window.location.reload()
  }

  return (
    <MainLayout>
      <div className="max-w-4xl mx-auto space-y-8">
        <motion.div
          initial={{ opacity: 0, y: -20 }}
          animate={{ opacity: 1, y: 0 }}
          className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4"
        >
          <div>
            <h1 className="text-2xl font-display font-bold text-light-text dark:text-dark-text">
              Ajustes
            </h1>
            <p className="text-light-text-secondary dark:text-dark-text-secondary mt-1">
              Configura tu experiencia, gestiona bloques y haz copias de seguridad
            </p>
          </div>
        </motion.div>

        <motion.div
          initial={{ opacity: 0, y: 20 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ delay: 0.1 }}
          className="grid grid-cols-2 sm:grid-cols-4 gap-4"
        >
          <Card className="text-center p-4">
            <div className="text-2xl font-display font-bold text-light-primary dark:text-dark-primary">{stats.totalQuestions}</div>
            <div className="text-xs text-light-text-secondary dark:text-dark-text-secondary">Preguntas</div>
          </Card>
          <Card className="text-center p-4">
            <div className="text-2xl font-display font-bold text-light-accent dark:text-dark-accent">{stats.totalCaseStudies}</div>
            <div className="text-xs text-light-text-secondary dark:text-dark-text-secondary">Casos prácticos</div>
          </Card>
          <Card className="text-center p-4">
            <div className="text-2xl font-display font-bold text-light-success dark:text-dark-success">{stats.testsCompleted}</div>
            <div className="text-xs text-light-text-secondary dark:text-dark-text-secondary">Tests completados</div>
          </Card>
          <Card className="text-center p-4">
            <div className="text-2xl font-display font-bold text-light-sunset dark:text-dark-sunset">{stats.streak}</div>
            <div className="text-xs text-light-text-secondary dark:text-dark-text-secondary">Racha actual</div>
          </Card>
        </motion.div>

        <motion.div
          initial={{ opacity: 0, y: 20 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ delay: 0.15 }}
          className="card p-6"
        >
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              <FolderPlus className="w-5 h-5 text-light-primary dark:text-dark-primary" />
              Bloques y carpetas
            </CardTitle>
            <CardDescription>Organiza las preguntas y filtra los tests por bloque</CardDescription>
          </CardHeader>
          <CardContent className="space-y-4">
            <div className="flex flex-col sm:flex-row gap-2">
              <Input
                value={newBlockName}
                onChange={e => setNewBlockName(e.target.value)}
                onKeyDown={e => {
                  if (e.key === 'Enter') {
                    e.preventDefault()
                    handleCreateBlock()
                  }
                }}
                placeholder="Nombre del nuevo bloque"
                className="flex-1"
              />
              <div className="flex items-center gap-2">
                {BLOCK_COLORS.slice(0, 6).map(color => (
                  <button
                    key={color}
                    type="button"
                    onClick={() => setNewBlockColor(color)}
                    aria-label={`Usar color ${color}`}
                    className={clsx(
                      'w-7 h-7 rounded-lg border-2 transition-transform',
                      newBlockColor === color
                        ? 'border-light-text dark:border-dark-text scale-110'
                        : 'border-transparent hover:scale-105'
                    )}
                    style={{ backgroundColor: color }}
                  />
                ))}
              </div>
              <Button onClick={handleCreateBlock} disabled={!newBlockName.trim()} className="gap-2">
                <Plus className="w-4 h-4" />
                Crear
              </Button>
            </div>

            {blocksLoading ? (
              <p className="text-sm text-light-text-secondary dark:text-dark-text-secondary">
                Cargando bloques…
              </p>
            ) : blocks.length === 0 ? (
              <p className="text-sm text-light-text-secondary dark:text-dark-text-secondary">
                Todavía no hay bloques. Las preguntas sin bloque aparecen bajo «Sin bloque».
              </p>
            ) : (
              <ul className="divide-y divide-light-surface-border dark:divide-dark-surface-border">
                {blocks.map(block => (
                  <li key={block.id} className="flex items-center justify-between gap-3 py-2.5">
                    <div className="flex items-center gap-3 min-w-0">
                      <span
                        className="w-3 h-3 rounded-full flex-shrink-0"
                        style={{ backgroundColor: block.color }}
                      />
                      <span className="truncate text-light-text dark:text-dark-text">{block.name}</span>
                    </div>
                    <Button
                      variant="ghost"
                      size="sm"
                      aria-label={`Eliminar bloque ${block.name}`}
                      onClick={() => block.id !== undefined && handleDeleteBlock(block.id, block.name)}
                    >
                      <Trash2 className="w-4 h-4" />
                    </Button>
                  </li>
                ))}
              </ul>
            )}
          </CardContent>
        </motion.div>

        <motion.div
          initial={{ opacity: 0, y: 20 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ delay: 0.2 }}
          className="card p-6"
        >
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              <Palette className="w-5 h-5 text-light-primary dark:text-dark-primary" />
              Apariencia
            </CardTitle>
            <CardDescription>Elige tu tema preferido</CardDescription>
          </CardHeader>
          <CardContent>
            <div className="grid grid-cols-3 gap-3">
              {([
                { value: 'light', label: 'Claro', icon: Sun, desc: '1ª Equipación 26/27' },
                { value: 'dark', label: 'Oscuro', icon: Moon, desc: '3ª Equipación 26/27' },
                { value: 'system', label: 'Sistema', icon: Monitor, desc: 'Automático' },
              ] as const).map(({ value, label, icon: Icon, desc }) => (
                <Button
                  key={value}
                  variant={theme === value ? 'primary' : 'outline'}
                  className="h-24 flex-col gap-2 py-4"
                  onClick={() => handleThemeChange(value)}
                >
                  <Icon className="w-6 h-6" />
                  <span className="font-medium">{label}</span>
                  <span className="text-xs text-light-text-secondary dark:text-dark-text-secondary">{desc}</span>
                </Button>
              ))}
            </div>
          </CardContent>
        </motion.div>

        <motion.div
          initial={{ opacity: 0, y: 20 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ delay: 0.3 }}
          className="card p-6"
        >
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              <Database className="w-5 h-5 text-light-primary dark:text-dark-primary" />
              Copia de seguridad
            </CardTitle>
            <CardDescription>Exporta e importa todos tus datos en un archivo JSON</CardDescription>
          </CardHeader>
          <CardContent className="space-y-4">
            <div className="grid sm:grid-cols-2 gap-4">
              <Button onClick={handleExport} className="gap-2 h-14">
                <FileJson className="w-5 h-5" />
                <div className="text-left">
                  <div className="font-medium">Exportar backup</div>
                  <div className="text-xs text-light-text-secondary dark:text-dark-text-secondary">Descargar .json completo</div>
                </div>
              </Button>
              
              <div className="relative">
                <input
                  type="file"
                  accept=".json"
                  onChange={e => e.target.files?.[0] && handleImport(e.target.files[0])}
                  className="hidden"
                  id="import-file"
                />
                <Button variant="outline" onClick={() => document.getElementById('import-file')?.click()} className="gap-2 h-14">
                  <FileJson className="w-5 h-5" />
                  <div className="text-left">
                    <div className="font-medium">Importar backup</div>
                    <div className="text-xs text-light-text-secondary dark:text-dark-text-secondary">Restaurar desde .json</div>
                  </div>
                </Button>
              </div>
            </div>
            <p className="text-xs text-light-text-secondary dark:text-dark-text-secondary">
              El backup incluye: preguntas, casos, resultados, bloques y configuración.
            </p>
          </CardContent>
        </motion.div>

        <motion.div
          initial={{ opacity: 0, y: 20 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ delay: 0.6 }}
          className="card p-6 border-light-error/30 dark:border-dark-error/30 bg-light-error-bg/30 dark:bg-dark-error-bg/30"
        >
          <CardHeader>
            <CardTitle className="flex items-center gap-2 text-light-error dark:text-dark-error">
              <Trash2 className="w-5 h-5" />
              Zona de peligro
            </CardTitle>
            <CardDescription>Acciones irreversibles. Úsalas con extrema precaución.</CardDescription>
          </CardHeader>
          <CardContent>
            <Button 
              variant="danger"
              onClick={handleClearAll}
              className="w-full gap-2"
            >
              <Trash2 className="w-5 h-5" />
              <div className="text-left">
                <div className="font-medium">Borrar TODOS los datos</div>
                <div className="text-xs opacity-80">Elimina preguntas, casos, tests, bloques y resultados. NO se puede deshacer.</div>
              </div>
            </Button>
            <div className="p-3 rounded-xl bg-light-background dark:bg-dark-background text-center text-sm text-light-text-secondary dark:text-dark-text-secondary mt-4">
              <p className="font-medium text-light-error dark:text-dark-error">⚠️ Esta acción es permanente</p>
              <p>Exporta un backup antes si quieres conservar tus datos.</p>
            </div>
          </CardContent>
        </motion.div>

        <motion.div
          initial={{ opacity: 0, y: 20 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ delay: 0.7 }}
          className="card p-6 text-center"
        >
          <form action="/api/logout" method="POST">
            <Button 
              type="submit"
              variant="ghost" 
              className="gap-2 text-light-error dark:text-dark-error hover:bg-light-error-bg/50 dark:hover:bg-dark-error-bg/50"
            >
              <LogOut className="w-5 h-5" />
              Cerrar sesión
            </Button>
          </form>
          <p className="text-xs text-light-text-secondary dark:text-dark-text-secondary mt-3">
            Tu sesión expira en 30 días (si marcaste &quot;Recuérdame&quot;) o 24 horas.
          </p>
        </motion.div>
      </div>
    </MainLayout>
  )
}