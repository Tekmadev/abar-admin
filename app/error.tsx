'use client';

import { Button } from '@/components/ui';

export default function ErrorPage({ retry }: { error: Error; retry: () => void }) {
  return (
    <main className="mx-auto grid max-w-md justify-items-start gap-4 px-screen py-16">
      <h1 className="text-h1">This page could not be read</h1>
      <p>The database did not answer as it should. Nothing was changed.</p>
      <Button onClick={retry}>Try again</Button>
    </main>
  );
}
