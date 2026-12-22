import { Button } from './Button';

/** What went wrong, in a form. */
export function FormError({ children }: { children: React.ReactNode }) {
  return (
    <p role="alert" className="rounded-md bg-over-band px-3.5 py-2.5 text-over">
      {children}
    </p>
  );
}

/** Stands in for content that could not load. */
export function LoadError({ error, onRetry }: { error: Error; onRetry: () => void }) {
  return (
    <div role="alert" className="flex flex-wrap items-center gap-4 rounded-md bg-over-band p-4">
      <p className="text-over">{error.message}</p>
      <Button variant="secondary" onClick={onRetry}>
        Try again
      </Button>
    </div>
  );
}

export function Loading({ what }: { what: string }) {
  return (
    <p role="status" className="py-10 text-ink-soft">
      Loading {what}…
    </p>
  );
}
