// Button styles, shared by <Button> and the few buttons built outside React
// (MapLibre popups).

export type ButtonVariant = 'primary' | 'secondary' | 'quiet'
export type ButtonSize = 'sm' | 'md'

const BASE =
  'inline-flex shrink-0 items-center justify-center gap-2 whitespace-nowrap rounded-control font-semibold transition-colors disabled:cursor-not-allowed disabled:opacity-50'

const VARIANTS: Record<ButtonVariant, string> = {
  // One per screen: the action the screen exists for.
  primary: 'bg-ink text-surface hover:bg-ink-raised',
  secondary: 'border border-line-strong bg-surface text-ink hover:bg-sunken',
  quiet: 'text-ink hover:bg-sunken',
}

const SIZES: Record<ButtonSize, string> = {
  sm: 'h-8 px-3 text-sm',
  md: 'h-10 px-4 text-sm',
}

/** Icon-only buttons: as wide as they are tall. */
const SQUARE_SIZES: Record<ButtonSize, string> = {
  sm: 'h-8 w-8 text-sm',
  md: 'h-10 w-10 text-sm',
}

/** The class string alone, for elements that are not <Button> (MapLibre popup buttons, labels). */
export function buttonClass(variant: ButtonVariant = 'secondary', size: ButtonSize = 'sm', square = false): string {
  return `${BASE} ${VARIANTS[variant]} ${(square ? SQUARE_SIZES : SIZES)[size]}`
}
