import { cva, type VariantProps } from 'class-variance-authority';
import type { ComponentPropsWithRef, ReactNode } from 'react';

import { cn } from '@/lib/cn';

/** The panel's few parts, on Abar's tokens (app/tokens.css). */

export const button = cva(
  [
    'inline-flex shrink-0 items-center justify-center gap-2 rounded-pill font-semibold whitespace-nowrap select-none',
    'transition-colors duration-(--abar-duration-fast) ease-move',
    'focus-visible:focus-ring disabled:cursor-default disabled:opacity-40',
  ],
  {
    variants: {
      look: {
        primary: 'bg-primary text-on-primary hover:bg-primary-hover',
        secondary: 'bg-surface text-ink ring-line-strong hover:bg-sunken',
        quiet: 'text-ink hover:bg-sunken',
        danger: 'bg-danger text-on-danger hover:bg-danger-hover',
        dangerQuiet: 'text-danger hover:bg-danger-soft',
      },
      size: {
        small: 'h-touch px-4 text-small',
        normal: 'h-button px-6 text-body',
      },
    },
    defaultVariants: { look: 'primary', size: 'normal' },
  },
);

export function Button({
  look,
  size,
  className,
  type = 'button',
  ...props
}: ComponentPropsWithRef<'button'> & VariantProps<typeof button>) {
  return <button type={type} className={cn(button({ look, size }), className)} {...props} />;
}

export function Field({
  label,
  hint,
  className,
  id,
  ...props
}: ComponentPropsWithRef<'input'> & { label: string; hint?: string; id: string }) {
  return (
    <div className={cn('grid gap-1.5', className)}>
      <label htmlFor={id} className="text-small font-semibold">
        {label}
      </label>
      <input
        id={id}
        aria-describedby={hint === undefined ? undefined : `${id}-hint`}
        className="h-input w-full min-w-0 rounded-input bg-surface px-4 text-body ring-control placeholder:text-muted focus-visible:focus-ring"
        {...props}
      />
      {hint === undefined ? null : (
        <p id={`${id}-hint`} className="text-small text-muted">
          {hint}
        </p>
      )}
    </div>
  );
}

/** Six digits from the authenticator app. Phones and password managers fill it in. */
export function CodeField({
  id,
  label = 'Code from your authenticator app',
}: {
  id: string;
  label?: string;
}) {
  return (
    <Field
      id={id}
      name="code"
      label={label}
      inputMode="numeric"
      autoComplete="one-time-code"
      maxLength={7}
      required
      className="max-w-56"
    />
  );
}

export function Problem({ children }: { children: ReactNode }) {
  return (
    <p role="alert" className="rounded-input bg-danger-soft px-4 py-3 text-small text-danger">
      {children}
    </p>
  );
}

const tag = cva(
  'inline-flex min-h-6 w-fit items-center rounded-pill px-2.5 text-caption font-semibold',
  {
    variants: {
      tone: {
        plain: 'bg-sunken text-ink',
        wait: 'bg-reward-soft text-ink',
        good: 'bg-success-soft text-success',
        bad: 'bg-danger-soft text-danger',
      },
    },
    defaultVariants: { tone: 'plain' },
  },
);
export type Tone = NonNullable<VariantProps<typeof tag>['tone']>;

export function Tag({ tone, children }: { tone?: Tone; children: ReactNode }) {
  return <span className={tag({ tone })}>{children}</span>;
}

/** A page's name, with what it is (a tag) beside it or where it leads (a link) across from it. */
export function PageTitle({
  title,
  tag: beside,
  children,
}: {
  title: string;
  tag?: ReactNode;
  children?: ReactNode;
}) {
  return (
    <div className="flex min-h-touch flex-wrap items-center gap-x-4 gap-y-2">
      <h1 className="min-w-0 text-h1 wrap-break-word">{title}</h1>
      {beside}
      {children === undefined ? null : <div className="ml-auto">{children}</div>}
    </div>
  );
}

export function Section({
  title,
  aside,
  children,
}: {
  title: string;
  aside?: ReactNode;
  children: ReactNode;
}) {
  return (
    <section className="grid gap-3">
      <div className="flex flex-wrap items-baseline justify-between gap-x-4">
        <h2 className="text-h2">{title}</h2>
        {aside}
      </div>
      {children}
    </section>
  );
}

/** Rows on one sheet of paper, with a line between them. */
export function Sheet({ children, className }: { children: ReactNode; className?: string }) {
  return (
    <div className={cn('divide-y divide-line rounded-card bg-surface ring-line', className)}>
      {children}
    </div>
  );
}

export function Facts({ facts }: { facts: (readonly [string, ReactNode])[] }) {
  return (
    <Sheet>
      <dl className="grid divide-y divide-line">
        {facts.map(([name, value]) => (
          <div
            key={name}
            className="flex min-h-touch flex-wrap items-center justify-between gap-x-6 px-4 py-2"
          >
            <dt className="text-small text-muted">{name}</dt>
            <dd className="min-w-0 text-small wrap-break-word tabular-nums">{value}</dd>
          </div>
        ))}
      </dl>
    </Sheet>
  );
}

export function Empty({ children }: { children: ReactNode }) {
  return <p className="rounded-card bg-sunken px-4 py-6 text-small text-muted">{children}</p>;
}
