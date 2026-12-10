import React, { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState } from 'react'
import { AlertCircle, Check, ChevronDown, CircleHelp, Upload, X, type AppIcon } from './icons'

/* ==========================================================================
   UI primitives — styling resolves through tokens.css / app.css.
   All styling resolves through tokens.css / app.css. No inline color literals.
   ========================================================================== */

export function Button({
  variant = 'secondary', size = 'md', icon: Icon, loading, children, className = '', ...rest
}: React.ButtonHTMLAttributes<HTMLButtonElement> & {
  variant?: 'primary' | 'secondary' | 'ghost'; size?: 'sm' | 'md'; icon?: AppIcon; loading?: boolean
}) {
  return (
    <button
      {...rest}
      disabled={rest.disabled || loading}
      className={`btn btn-${variant} ${size === 'sm' ? 'btn-sm' : ''} ${className}`}
    >
      {loading ? <span className="btn-spinner" aria-hidden="true" /> : Icon ? <Icon size={size === 'sm' ? 16 : 18} strokeWidth={1.75} aria-hidden="true" /> : null}
      {children}
    </button>
  )
}

export function Chip({ color, label, count, active, onClick }: {
  color: string; label: string; count?: number; active?: boolean; onClick?: () => void
}) {
  return (
    <button className="chip" aria-pressed={!!active} onClick={onClick} type="button">
      <span className="chip-dot" style={{ background: color, border: color === 'var(--paper)' ? '1px solid var(--ink)' : undefined }} />
      {label}
      {count !== undefined && <span className="mono" style={{ opacity: .7 }}>{count}</span>}
    </button>
  )
}

export function Panel({ title, children, className = '' }: { title?: React.ReactNode; children: React.ReactNode; className?: string }) {
  return <section className={`panel ${className}`}>{title && <h3 className="display" style={{ font: 'var(--text-title-md)', margin: '0 0 12px' }}>{title}</h3>}{children}</section>
}

export function Card({ children, rotate, className = '', onClick, title }: {
  children: React.ReactNode; rotate?: number; className?: string; onClick?: () => void; title?: string
}) {
  const Comp = onClick ? 'button' : 'div'
  return (
    <Comp
      className={`paper-card ${className}`}
      style={{ transform: rotate ? `rotate(${rotate}deg)` : undefined, textAlign: 'left', display: 'block', width: '100%', padding: 0, border: 0 }}
      onClick={onClick}
      title={title}
    >{children}</Comp>
  )
}

export function Input({ label, error, hint, ...rest }: React.InputHTMLAttributes<HTMLInputElement> & { label?: string; error?: string; hint?: string }) {
  return (
    <label style={{ display: 'block' }}>
      {label && <span className="field-label">{label}</span>}
      <input {...rest} className="field" aria-invalid={!!error} />
      {error ? <span className="field-error">{error}</span> : hint ? <span className="field-hint">{hint}</span> : null}
    </label>
  )
}

/** Select — a designed dropdown built on the shared pop-menu primitive.
    Native <select> renders an OS-styled white list that reads as a patch on
    the warm paper surface; every dropdown in the product goes through here. */
export function Select<T extends string>({ value, options, onChange, label, ariaLabel, disabled, className = '' }: {
  value: T
  options: { value: T; label: string; color?: string }[]
  onChange: (v: T) => void
  label?: string
  ariaLabel?: string
  disabled?: boolean
  className?: string
}) {
  const [open, setOpen] = useState(false)
  const ref = useRef<HTMLDivElement>(null)
  useEffect(() => {
    if (!open) return
    const onDoc = (e: PointerEvent) => { if (!ref.current?.contains(e.target as Node)) setOpen(false) }
    const onKey = (e: KeyboardEvent) => { if (e.key === 'Escape') { e.stopPropagation(); setOpen(false) } }
    document.addEventListener('pointerdown', onDoc)
    window.addEventListener('keydown', onKey)
    return () => { document.removeEventListener('pointerdown', onDoc); window.removeEventListener('keydown', onKey) }
  }, [open])
  return (
    <div ref={ref} className={`select-wrap ${className}`} style={{ position: 'relative' }}>
      {label && <span className="field-label">{label}</span>}
      <button type="button" disabled={disabled} aria-label={ariaLabel} aria-haspopup="listbox" aria-expanded={open}
        className="select-trigger" onClick={e => { e.stopPropagation(); setOpen(v => !v) }}>
        <span className="select-value">{options.find(o => o.value === value)?.label ?? value}</span>
        <ChevronDown size={15} strokeWidth={1.75} className="select-caret" aria-hidden="true" style={{ transform: open ? 'rotate(180deg)' : undefined }} />
      </button>
      {open && <div role="listbox" aria-label={ariaLabel} className="pop-menu select-menu">
        {options.map(o => <button key={o.value} type="button" role="option" aria-selected={o.value === value}
          className="pop-item" onClick={e => { e.stopPropagation(); setOpen(false); if (o.value !== value) onChange(o.value) }}>
          {o.color && <span className="chip-dot" style={{ background: o.color }} aria-hidden="true" />}
          {o.label}
          <Check size={15} strokeWidth={1.75} className="pop-check" aria-hidden="true" />
        </button>)}
      </div>}
    </div>
  )
}

/* --- Toast: 1.4s auto-dismiss, same timing as the canvas copy hint --- */
type ToastItem = { id: number; message: string; type: 'success' | 'error' }
const ToastCtx = createContext<{ push: (message: string, type?: ToastItem['type']) => void }>({ push: () => {} })
export const useToast = () => useContext(ToastCtx)

/* --- Ask: one global prompt surface for confirms and notices. Replaces every
   native window.confirm/alert so destructive actions read like the rest of
   the product. `confirm()` resolves true/false; `notice()` is single-button. --- */
type AskOptions = {
  title: string
  message: React.ReactNode
  eyebrow?: string
  confirmText?: string
  cancelText?: string
  tone?: 'default' | 'danger'
  kind?: 'confirm' | 'notice'
}
type AskFn = (options: AskOptions) => Promise<boolean>
const AskCtx = createContext<AskFn>(() => Promise.resolve(false))
export const useAsk = () => useContext(AskCtx)

export function AskHost({ children }: { children: React.ReactNode }) {
  const [options, setOptions] = useState<AskOptions | null>(null)
  const resolveRef = useRef<((v: boolean) => void) | null>(null)
  const ask = useCallback<AskFn>(o => new Promise<boolean>(resolve => {
    resolveRef.current = resolve
    setOptions(o)
  }), [])
  const settle = useCallback((v: boolean) => {
    setOptions(null)
    const resolve = resolveRef.current
    resolveRef.current = null
    resolve?.(v)
  }, [])

  return (
    <AskCtx.Provider value={ask}>
      {children}
      {options && <Modal title={options.title} eyebrow={options.eyebrow} onClose={() => settle(false)}>
        <div className={`ask-dialog${options.tone === 'danger' ? ' is-danger' : ''}`}>
          <span className="ask-badge" aria-hidden="true">
            {options.tone === 'danger' ? <AlertCircle size={18} strokeWidth={1.75} /> : options.kind === 'notice' ? <Check size={18} strokeWidth={1.75} /> : <CircleHelp size={18} strokeWidth={1.75} />}
          </span>
          <p className="ask-message">{options.message}</p>
        </div>
        <DialogFoot>
          {options.kind !== 'notice' && <Button variant="ghost" onClick={() => settle(false)}>{options.cancelText || '取消'}</Button>}
          <Button variant={options.tone === 'danger' ? 'primary' : 'secondary'} onClick={() => settle(true)}>
            {options.confirmText || (options.kind === 'notice' ? '知道了' : '确定')}
          </Button>
        </DialogFoot>
      </Modal>}
    </AskCtx.Provider>
  )
}

export function ToastHost({ children }: { children: React.ReactNode }) {
  const [items, setItems] = useState<ToastItem[]>([])
  const seq = useRef(0)
  const push = useCallback((message: string, type: ToastItem['type'] = 'success') => {
    const id = ++seq.current
    setItems(prev => [...prev, { id, message, type }])
    window.setTimeout(() => setItems(prev => prev.filter(i => i.id !== id)), 1400)
  }, [])
  const value = useMemo(() => ({ push }), [push])
  return (
    <ToastCtx.Provider value={value}>
      {children}
      <div className="toast-host" role="status" aria-live="polite">
        {items.map(i => <div key={i.id} className="toast" style={{ marginBottom: 6 }}>
          {i.type === 'success' ? <Check size={13} strokeWidth={1.75} aria-hidden="true" /> : <AlertCircle size={13} strokeWidth={1.75} aria-hidden="true" />}
          {' '}{i.message}
        </div>)}
      </div>
    </ToastCtx.Provider>
  )
}

/** A1: the single modal/drawer primitive. All dialogs use the same head,
    body, foot rhythm; ≤767px modals slide up as bottom sheets. */
function useDialogKeys(onClose: () => void) {
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => { if (e.key === 'Escape') { e.stopPropagation(); onClose() } }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [onClose])
}

function DialogHead({ title, eyebrow, subtitle, onClose }: { title: string; eyebrow?: string; subtitle?: string; onClose: () => void }) {
  return (
    <header className="dialog-head">
      <div className="dialog-head-copy">
        {eyebrow && <span className="dialog-eyebrow">{eyebrow}</span>}
        <h2 className="display">{title}</h2>
        {subtitle && <p className="dialog-subtitle">{subtitle}</p>}
      </div>
      <button className="btn btn-ghost btn-sm dialog-close" aria-label="关闭" title="关闭 (Esc)" onClick={onClose}>
        <X size={18} strokeWidth={1.75} />
      </button>
    </header>
  )
}

export function Modal({ title, eyebrow, subtitle, children, onClose, wide, fixed, className = '' }: { title: string; eyebrow?: string; subtitle?: string; children: React.ReactNode; onClose: () => void; wide?: boolean; fixed?: boolean; className?: string }) {
  useDialogKeys(onClose)
  return (
    <div className="overlay" onMouseDown={e => { if (e.target === e.currentTarget) onClose() }}>
      <div className={`modal${wide ? ' modal-wide' : ''}${fixed ? ' modal-fixed' : ''} ${className}`.trim()} role="dialog" aria-modal="true" aria-label={title}>
        <DialogHead title={title} eyebrow={eyebrow} subtitle={subtitle} onClose={onClose} />
        <div className="dialog-body">{children}</div>
      </div>
    </div>
  )
}

export function Drawer({ title, eyebrow, subtitle, children, onClose }: { title: string; eyebrow?: string; subtitle?: string; children: React.ReactNode; onClose: () => void }) {
  useDialogKeys(onClose)
  return (
    <>
      <div className="overlay overlay-bare" onMouseDown={e => { if (e.target === e.currentTarget) onClose() }} />
      <aside className="drawer" role="dialog" aria-modal="true" aria-label={title}>
        <DialogHead title={title} eyebrow={eyebrow} subtitle={subtitle} onClose={onClose} />
        <div className="dialog-body">{children}</div>
      </aside>
    </>
  )
}

/** Shared right-aligned action row for dialogs. */
export function DialogFoot({ children }: { children: React.ReactNode }) {
  return <footer className="dialog-foot">{children}</footer>
}

/** 拖拽 / 点击附图：带缩略图预览与移除的纸面投放区，反馈等上传场景共用。 */
export function ImageDropzone({ file, onFile, accept = 'image/jpeg,image/png,image/webp,image/gif', maxMB = 5 }: {
  file: File | null
  onFile: (f: File | null) => void
  accept?: string
  maxMB?: number
}) {
  const [over, setOver] = useState(false)
  const [err, setErr] = useState('')
  const [preview, setPreview] = useState<string | null>(null)
  const inputRef = useRef<HTMLInputElement>(null)

  useEffect(() => {
    if (!file) { setPreview(null); return }
    const url = URL.createObjectURL(file)
    setPreview(url)
    return () => URL.revokeObjectURL(url)
  }, [file])

  const take = (f: File | undefined | null) => {
    if (!f) return
    if (!f.type.startsWith('image/')) { setErr('只能放图片文件'); return }
    if (f.size > maxMB * 1024 * 1024) { setErr(`图片不能超过 ${maxMB}MB`); return }
    setErr('')
    onFile(f)
  }

  return (
    <div className="dropzone-wrap">
      <input ref={inputRef} type="file" accept={accept} hidden
        onChange={e => { take(e.target.files?.[0]); e.target.value = '' }} />
      <div
        className={`dropzone${over ? ' is-over' : ''}${file ? ' has-file' : ''}`}
        role="button" tabIndex={0}
        aria-label="上传图片，可拖拽或点击选择"
        onClick={() => inputRef.current?.click()}
        onKeyDown={e => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); inputRef.current?.click() } }}
        onDragOver={e => { e.preventDefault(); setOver(true) }}
        onDragLeave={e => { e.preventDefault(); setOver(false) }}
        onDrop={e => { e.preventDefault(); setOver(false); take(e.dataTransfer.files?.[0]) }}
      >
        {preview && file ? (
          <>
            <img className="dropzone-preview" src={preview} alt="待上传图片预览" />
            <div className="dropzone-info">
              <strong>{file.name}</strong>
              <span>{(file.size / 1024).toFixed(0)} KB · 点击或拖入可替换</span>
            </div>
            <button type="button" className="dropzone-remove" aria-label="移除图片" title="移除图片"
              onClick={e => { e.stopPropagation(); setErr(''); onFile(null); if (inputRef.current) inputRef.current.value = '' }}>
              <X size={14} strokeWidth={1.75} />
            </button>
          </>
        ) : (
          <>
            <span className="dropzone-icon"><Upload size={22} strokeWidth={1.75} /></span>
            <div className="dropzone-copy">
              <strong>把图片拖到这里，或点击选择</strong>
              <span>JPG / PNG / WebP / GIF · 不超过 {maxMB}MB</span>
            </div>
          </>
        )}
      </div>
      {err && <p className="dropzone-error">{err}</p>}
    </div>
  )
}

export function EmptyState({ icon: Icon, title, description, action }: {
  icon: AppIcon; title: string; description?: string; action?: React.ReactNode
}) {
  return (
    <div style={{ display: 'grid', placeItems: 'center', textAlign: 'center', padding: '48px 20px', gap: 12 }}>
      <Icon size={32} strokeWidth={1.75} />
      <div className="display" style={{ fontWeight: 700, fontSize: 18 }}>{title}</div>
      {description && <div style={{ color: 'var(--ink-soft)', fontSize: 13 }}>{description}</div>}
      {action}
    </div>
  )
}

export function Avatar({ name, size = 32 }: { name: string; size?: number }) {
  return (
    <span aria-label={name} style={{
      display: 'inline-grid', placeItems: 'center', width: size, height: size, flex: `0 0 ${size}px`,
      borderRadius: '50%', background: 'var(--mat)', color: 'var(--paper)',
      fontFamily: 'var(--font-display)', fontWeight: 700, fontSize: size * .42,
    }}>{name.trim().slice(0, 1).toUpperCase() || '?'}</span>
  )
}
