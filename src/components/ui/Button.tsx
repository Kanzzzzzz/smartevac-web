import type { ComponentPropsWithRef, ReactNode } from 'react'
import type { LucideIcon } from 'lucide-react'
import { buttonClass, type ButtonSize, type ButtonVariant } from './buttonClass'

/**
 * The app's one button. `pending` shows a spinner and `pendingLabel` while
 * the server works, and disables the button: nothing is shown as done until
 * the server says so.
 */
export function Button({
  variant = 'secondary',
  size = 'sm',
  icon: Icon,
  square = false,
  pending = false,
  pendingLabel,
  className = '',
  children,
  disabled,
  type = 'button',
  ...rest
}: ComponentPropsWithRef<'button'> & {
  variant?: ButtonVariant
  size?: ButtonSize
  icon?: LucideIcon
  /** Icon-only: give it an aria-label. */
  square?: boolean
  pending?: boolean
  /** e.g. "Saving…"; defaults to the normal label. */
  pendingLabel?: ReactNode
}) {
  return (
    <button
      type={type}
      disabled={disabled || pending}
      aria-busy={pending || undefined}
      className={`${buttonClass(variant, size, square)} ${pending ? 'disabled:cursor-wait' : ''} ${className}`}
      {...rest}
    >
      {pending ? (
        // currentColor, so it shows on ink and on Sheet alike.
        <span
          aria-hidden="true"
          className="h-4 w-4 animate-spin rounded-full border-2 border-current border-t-transparent motion-reduce:animate-none"
        />
      ) : (
        Icon && <Icon aria-hidden="true" className="h-4 w-4 shrink-0" strokeWidth={2} />
      )}
      {pending ? (pendingLabel ?? children) : children}
    </button>
  )
}
