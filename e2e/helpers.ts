import AxeBuilder from '@axe-core/playwright';
import { expect, type Page, test as base } from '@playwright/test';

import { STAND_IN } from './stand-in.ts';

export { expect };

/** Fails a test when a page breaks its security policy or its scripts throw. */
export const test = base.extend<{ watched: undefined }>({
  watched: [
    async ({ page }, use) => {
      const problems: string[] = [];
      page.on('pageerror', (error) => problems.push(error.message));
      page.on('console', (message) => {
        if (/content security policy|hydrat/i.test(message.text())) problems.push(message.text());
      });
      await use(undefined);
      expect(problems, 'what broke in the page').toEqual([]);
    },
    { auto: true },
  ],
});

let made = 0;
/** An email with a world of its own in the stand-in. */
export function someone(kind: 'owner' | 'viewer' | 'new' | 'stale' | 'nobody'): string {
  made += 1;
  return `${kind}-${process.pid}-${made}-${Date.now()}@example.com`;
}

export async function givePassword(page: Page, email: string) {
  await page.goto('/sign-in');
  await page.getByLabel('Email').fill(email);
  await page.getByLabel('Password').fill(STAND_IN.password);
  await page.getByRole('button', { name: 'Sign in' }).click();
}

export async function signIn(page: Page, kind: 'owner' | 'viewer' | 'stale', trust = false) {
  await givePassword(page, someone(kind));
  await page.getByLabel('Code from your authenticator app').fill(STAND_IN.code);
  if (trust) await page.getByLabel(/Trust this device/).check();
  await page.getByRole('button', { name: 'Continue' }).click();
  await expect(page.getByRole('heading', { level: 1, name: 'Home' })).toBeVisible();
}

/** What every page has to pass in each state: axe, and nothing sticks out at the side. */
export async function checkPage(page: Page) {
  await page.waitForFunction(() =>
    document
      .getAnimations()
      .filter((one) => one.effect?.getTiming().iterations !== Infinity)
      .every((one) => one.playState !== 'running'),
  );
  const { violations } = await new AxeBuilder({ page })
    .withTags(['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa', 'wcag22aa'])
    .analyze();
  expect(
    violations.map((one) => `${one.id}: ${one.nodes.map((node) => node.html).join(' | ')}`),
  ).toEqual([]);
  const out = await page.evaluate(() => {
    const root = document.documentElement;
    const found = root.scrollWidth > root.clientWidth + 1 ? [`page ${root.scrollWidth}`] : [];
    for (const one of document.querySelectorAll<HTMLElement>(
      'main :is(button, a, h1, h2, p, dd)',
    )) {
      if (one.checkVisibility() && one.scrollWidth > one.clientWidth + 1) found.push(one.innerText);
    }
    return found;
  });
  expect(out, 'what does not fit').toEqual([]);
}
