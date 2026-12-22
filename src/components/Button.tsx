const STYLES = {
  primary: 'bg-in text-on-in hover:bg-in-strong',
  secondary: 'border border-control bg-sheet text-ink hover:bg-band',
  danger: 'border border-over bg-sheet text-over hover:bg-over-band',
} as const;

const BASE =
  'inline-flex min-h-11 items-center justify-center gap-2 rounded-md px-4 font-semibold transition-colors disabled:opacity-60';

export const buttonClass = (variant: keyof typeof STYLES = 'primary') =>
  `${BASE} ${STYLES[variant]}`;

export function Button({
  variant = 'primary',
  type = 'button',
  className = '',
  ...props
}: React.ComponentProps<'button'> & { variant?: keyof typeof STYLES }) {
  return <button type={type} className={`${buttonClass(variant)} ${className}`} {...props} />;
}

/** A square button that shows only an icon. The label is its name for screen readers. */
export function IconButton({
  label,
  className = '',
  ...props
}: React.ComponentProps<'button'> & { label: string }) {
  return (
    <button
      type="button"
      aria-label={label}
      title={label}
      className={`inline-flex size-11 shrink-0 items-center justify-center rounded-md text-ink-soft transition-colors hover:bg-band hover:text-ink disabled:opacity-40 ${className}`}
      {...props}
    />
  );
}
