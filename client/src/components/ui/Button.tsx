import {
  forwardRef,
  type ButtonHTMLAttributes,
  type ReactNode
} from 'react';
import { Loader2 } from 'lucide-react';
import { cn } from '../../lib/cn';

type Variant = 'primary' | 'secondary' | 'ghost' | 'danger' | 'subtle';
type Size = 'sm' | 'md' | 'lg' | 'icon';

export interface ButtonProps extends ButtonHTMLAttributes<HTMLButtonElement> {
  variant?: Variant;
  size?: Size;
  loading?: boolean;
  icon?: ReactNode;
  fullWidth?: boolean;
}

const variants: Record<Variant, string> = {
  primary:
    'bg-gradient-to-b from-brand-500 to-brand-600 text-white shadow-sm hover:from-brand-400 hover:to-brand-600 hover:shadow-glow active:from-brand-600 active:to-brand-700 border border-brand-700/20',
  secondary:
    'bg-surface text-ink border border-line hover:bg-elevated hover:border-muted/30 shadow-sm',
  ghost: 'text-muted hover:text-ink hover:bg-elevated border border-transparent',
  danger:
    'bg-gradient-to-b from-rose-500 to-rose-600 text-white border border-rose-700/20 shadow-sm hover:from-rose-400 hover:to-rose-600',
  subtle: 'bg-brand-500/10 text-brand-700 dark:text-brand-300 hover:bg-brand-500/15 border border-transparent'
};

const sizes: Record<Size, string> = {
  sm: 'h-8 px-3 text-xs gap-1.5 rounded-lg',
  md: 'h-10 px-4 text-sm gap-2 rounded-xl',
  lg: 'h-11 px-5 text-sm gap-2 rounded-xl',
  icon: 'h-9 w-9 justify-center rounded-lg'
};

export const Button = forwardRef<HTMLButtonElement, ButtonProps>(function Button(
  {
    className,
    variant = 'primary',
    size = 'md',
    loading = false,
    icon,
    fullWidth,
    children,
    disabled,
    ...props
  },
  ref
) {
  return (
    <button
      ref={ref}
      className={cn(
        'inline-flex items-center justify-center font-medium transition-all duration-200',
        'disabled:pointer-events-none disabled:opacity-50 active:scale-[0.985]',
        variants[variant],
        sizes[size],
        fullWidth && 'w-full',
        className
      )}
      disabled={disabled || loading}
      aria-busy={loading || undefined}
      {...props}
    >
      {loading ? (
        <Loader2 className="h-4 w-4 animate-spin" aria-hidden />
      ) : (
        icon && <span className="shrink-0 [&>svg]:h-4 [&>svg]:w-4">{icon}</span>
      )}
      {children}
    </button>
  );
});
