import Link from 'next/link';

import { button } from '@/components/ui';

export default function NotFound() {
  return (
    <main className="mx-auto grid max-w-md justify-items-start gap-4 px-screen py-16">
      <h1 className="text-h1">Nothing is here</h1>
      <p>It may have been erased, or the address is wrong.</p>
      <Link href="/" className={button()}>
        Go to Home
      </Link>
    </main>
  );
}
