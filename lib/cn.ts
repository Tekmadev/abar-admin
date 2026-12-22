import { type ClassValue, clsx } from 'clsx';
import { extendTailwindMerge } from 'tailwind-merge';

// The panel's own type sizes, so that a size and a colour (both `text-*`) do not cancel out.
const merge = extendTailwindMerge({
  extend: {
    classGroups: { 'font-size': [{ text: ['h1', 'h2', 'h3', 'body', 'small', 'caption'] }] },
  },
});

export function cn(...classes: ClassValue[]): string {
  return merge(clsx(classes));
}
