import { useId } from 'react';

export const controlClass =
  'block min-h-11 w-full rounded-md border border-control bg-sheet px-3 py-2 text-base text-ink aria-invalid:border-over';

interface FieldProps {
  label: string;
  hint?: string;
  error?: string;
}

function useField({ hint, error }: FieldProps) {
  const id = useId();
  const noteId = `${id}-note`;
  return {
    noteId,
    control: {
      id,
      'aria-invalid': error ? true : undefined,
      'aria-describedby': error || hint ? noteId : undefined,
      className: controlClass,
    },
  };
}

function Frame({
  label,
  hint,
  error,
  id,
  noteId,
  children,
}: FieldProps & { id: string; noteId: string; children: React.ReactNode }) {
  return (
    <div>
      <label htmlFor={id} className="mb-1.5 block font-semibold">
        {label}
      </label>
      {children}
      {(error || hint) && (
        <p id={noteId} className={`mt-1.5 text-sm ${error ? 'text-over' : 'text-ink-soft'}`}>
          {error ?? hint}
        </p>
      )}
    </div>
  );
}

export function TextField({
  label,
  hint,
  error,
  ...props
}: FieldProps & React.ComponentProps<'input'>) {
  const { control, noteId } = useField({ label, hint, error });
  return (
    <Frame label={label} hint={hint} error={error} id={control.id} noteId={noteId}>
      <input {...control} {...props} />
    </Frame>
  );
}

export function SelectField({
  label,
  hint,
  error,
  ...props
}: FieldProps & React.ComponentProps<'select'>) {
  const { control, noteId } = useField({ label, hint, error });
  return (
    <Frame label={label} hint={hint} error={error} id={control.id} noteId={noteId}>
      <select {...control} {...props} />
    </Frame>
  );
}
