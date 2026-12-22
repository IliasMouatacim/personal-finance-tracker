'use client';

import { Plus } from 'lucide-react';
import { useState } from 'react';
import { Button } from './Button';
import { EntryDialog } from './EntryDialog';

export function AddEntryButton() {
  const [open, setOpen] = useState(false);
  return (
    <>
      <Button onClick={() => setOpen(true)}>
        <Plus aria-hidden className="size-5" />
        Add entry
      </Button>
      {open && <EntryDialog onClose={() => setOpen(false)} />}
    </>
  );
}
