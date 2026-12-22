'use client';

import { useCallback, useState } from 'react';

import { SetUp } from './code-forms';
import { Button } from './ui';

export function AddAuthenticator() {
  const [open, setOpen] = useState(false);
  const close = useCallback(() => {
    setOpen(false);
  }, []);
  if (!open) {
    return (
      <Button
        look="secondary"
        size="small"
        className="justify-self-start"
        onClick={() => {
          setOpen(true);
        }}
      >
        Add an authenticator
      </Button>
    );
  }
  return (
    <div className="grid max-w-md gap-4 rounded-card bg-surface p-5 ring-line">
      <SetUp first={false} onDone={close} />
      <Button look="quiet" size="small" onClick={close} className="justify-self-start">
        Cancel
      </Button>
    </div>
  );
}
