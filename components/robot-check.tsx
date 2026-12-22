'use client';

import Script from 'next/script';
import { useCallback, useEffect, useRef, useState } from 'react';

interface Turnstile {
  render: (place: HTMLElement, options: { sitekey: string }) => string;
  remove: (id: string) => void;
}

/** Cloudflare's check against robots. It adds its answer to the form it is in, good for one try. */
export function RobotCheck({ siteKey, nonce }: { siteKey: string; nonce?: string }) {
  const place = useRef<HTMLDivElement>(null);
  const [ready, setReady] = useState(false);
  const loaded = useCallback(() => {
    setReady(true);
  }, []);
  useEffect(() => {
    const { turnstile } = window as { turnstile?: Turnstile };
    if (!ready || turnstile === undefined || place.current === null) return undefined;
    const id = turnstile.render(place.current, { sitekey: siteKey });
    return () => {
      turnstile.remove(id);
    };
  }, [ready, siteKey]);
  return (
    <>
      <Script
        src="https://challenges.cloudflare.com/turnstile/v0/api.js?render=explicit"
        nonce={nonce}
        onReady={loaded}
      />
      <div ref={place} />
    </>
  );
}
