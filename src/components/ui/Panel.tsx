import { useId, type ReactNode } from 'react'

/**
 * A flat page panel: Sheet ground, a 1px rule, the panel radius and no
 * shadow (shadows are for things floating over the map). The title is the
 * panel's accessible name.
 */
export function Panel({
  title,
  icon,
  description,
  actions,
  children,
  className = '',
  bodyClassName = 'p-4',
  as: Tag = 'section',
  ...rest
}: {
  title?: ReactNode
  icon?: ReactNode
  description?: ReactNode
  actions?: ReactNode
  children?: ReactNode
  className?: string
  bodyClassName?: string
  as?: 'section' | 'article' | 'div' | 'li' | 'form'
  'aria-label'?: string
  'aria-busy'?: boolean
}) {
  const titleId = useId()
  return (
    <Tag
      aria-labelledby={title && !rest['aria-label'] ? titleId : undefined}
      className={`rounded-panel border border-line bg-surface ${className}`}
      {...rest}
    >
      {(title || actions) && (
        <header className="flex flex-wrap items-start justify-between gap-3 border-b border-line px-4 py-3">
          <div className="min-w-0 flex-1">
            {title && (
              <h2 id={titleId} className="flex items-center gap-2 text-lg font-semibold text-ink">
                {icon}
                {title}
              </h2>
            )}
            {description && <p className="mt-1 text-sm text-ink-muted">{description}</p>}
          </div>
          {actions && <div className="flex shrink-0 items-center gap-2">{actions}</div>}
        </header>
      )}
      {children !== undefined && <div className={bodyClassName}>{children}</div>}
    </Tag>
  )
}
