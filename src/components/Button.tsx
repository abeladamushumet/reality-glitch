import type { ComponentProps } from 'react';

type Variant = 'primary' | 'secondary' | 'quiet';

const VARIANTS: Record<Variant, string> = {
  primary: 'bg-violet text-stage font-semibold hover:bg-ink',
  secondary: 'border border-line bg-raised text-ink hover:border-muted',
  quiet: 'text-muted hover:text-ink',
};

const BASE =
  'inline-flex items-center justify-center gap-2 rounded-sm px-4 py-2.5 leading-none whitespace-nowrap transition-colors disabled:cursor-not-allowed disabled:opacity-45';

interface Styling {
  variant?: Variant;
}

export function Button({
  variant = 'secondary',
  className = '',
  ...props
}: ComponentProps<'button'> & Styling) {
  return (
    <button type="button" className={`${BASE} ${VARIANTS[variant]} ${className}`} {...props} />
  );
}

export function ButtonLink({
  variant = 'secondary',
  className = '',
  ...props
}: ComponentProps<'a'> & Styling) {
  return <a className={`${BASE} ${VARIANTS[variant]} ${className}`} {...props} />;
}
