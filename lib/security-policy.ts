/**
 * The page's content security policy. Scripts run only with the number made for this request, so
 * text that slips into a page cannot run; nothing may frame the panel or send its forms elsewhere.
 */
export function securityPolicy({
  nonce,
  development,
  robotCheck,
}: {
  nonce: string;
  development: boolean;
  robotCheck: boolean;
}): string {
  const turnstile = robotCheck ? ' https://challenges.cloudflare.com' : '';
  return [
    `default-src 'none'`,
    `script-src 'self' 'nonce-${nonce}' 'strict-dynamic'${development ? " 'unsafe-eval'" : ''}`,
    // Next.js writes style attributes and, in development, style elements.
    `style-src 'self' ${development ? "'unsafe-inline'" : `'nonce-${nonce}'`}`,
    `style-src-attr 'unsafe-inline'`,
    `img-src 'self' data:`,
    `font-src 'self'`,
    `connect-src 'self'${development ? ' ws:' : ''}`,
    `frame-src${turnstile || " 'none'"}`,
    `form-action 'self'`,
    `frame-ancestors 'none'`,
    `base-uri 'none'`,
    `manifest-src 'self'`,
  ].join('; ');
}
