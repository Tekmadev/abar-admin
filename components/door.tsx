import Image from 'next/image';
import type { ReactNode } from 'react';

/** The pages before somebody is in: the logo, and one thing to do. */
export function Door({ title, children }: { title: string; children: ReactNode }) {
  return (
    <main className="mx-auto grid min-h-dvh w-full max-w-md content-center gap-8 px-screen py-10">
      <Image
        src="/abar-logo-horizontal-color.svg"
        alt="Abar"
        width={132}
        height={44}
        unoptimized
        preload
        className="h-11 w-auto justify-self-start"
      />
      <div className="grid gap-6">
        <h1 className="text-h1">{title}</h1>
        {children}
      </div>
    </main>
  );
}
