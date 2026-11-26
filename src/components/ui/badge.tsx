import * as React from 'react'
import { cva, type VariantProps } from 'class-variance-authority'
import { cn } from '@/lib/utils'

const badgeVariants = cva(
  'inline-flex items-center gap-1 rounded-full px-2 py-0.5 text-[11px] font-medium whitespace-nowrap [&_svg]:size-3 [&_svg]:shrink-0',
  {
    variants: {
      variant: {
        default: 'bg-primary text-primary-foreground',
        secondary: 'bg-secondary text-secondary-foreground',
        outline: 'border text-muted-foreground',
        critical: 'bg-critical-soft text-critical',
        important: 'bg-important-soft text-[color-mix(in_oklch,var(--important),black_25%)] dark:text-important',
        info: 'bg-info-soft text-info',
        ok: 'bg-ok-soft text-ok',
        brand: 'bg-brand-soft text-brand',
      },
    },
    defaultVariants: { variant: 'secondary' },
  },
)

function Badge({ className, variant, ...props }: React.ComponentProps<'span'> & VariantProps<typeof badgeVariants>) {
  return <span data-slot="badge" className={cn(badgeVariants({ variant }), className)} {...props} />
}

export { Badge, badgeVariants }
