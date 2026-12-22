import { checkPage, expect, givePassword, signIn, someone, test } from './helpers.ts';
import { STAND_IN } from './stand-in.ts';

test.describe('getting in', () => {
  test('a browser that is not signed in sees only the sign-in page', async ({ page }) => {
    for (const path of ['/', '/sign-ups', `/sign-ups/${STAND_IN.lead}`, '/restaurants', '/team']) {
      await page.goto(path);
      await expect(page).toHaveURL('/sign-in');
    }
    await checkPage(page);
  });

  test('a wrong password and an account off the team get the same words', async ({ page }) => {
    await page.goto('/sign-in');
    await page.getByLabel('Email').fill(someone('owner'));
    await page.getByLabel('Password').fill('something else');
    await page.getByRole('button', { name: 'Sign in' }).click();
    const words = 'That email and password do not open the panel.';
    await expect(page.getByText(words)).toBeVisible();
    await givePassword(page, someone('nobody'));
    await expect(page.getByText(words)).toBeVisible();
    await expect(page).toHaveURL('/sign-in');
  });

  test('the password alone opens nothing, and a wrong code does not either', async ({ page }) => {
    await givePassword(page, someone('owner'));
    await expect(page.getByRole('heading', { name: 'Type your code' })).toBeVisible();
    await checkPage(page);
    await page.goto('/sign-ups');
    await expect(page).toHaveURL('/code');
    await page.getByLabel('Code from your authenticator app').fill('000000');
    await page.getByRole('button', { name: 'Continue' }).click();
    await expect(page.getByText('That code is not right.')).toBeVisible();
    await expect(page).toHaveURL('/code');
  });

  test('the first time sets up an authenticator', async ({ page }) => {
    await givePassword(page, someone('new'));
    await page.getByRole('button', { name: 'Show the QR code' }).click();
    await expect(page.getByRole('img', { name: /QR code/ })).toBeVisible();
    await checkPage(page);
    await page.getByLabel('The code it shows now').fill('123 456');
    await page.getByRole('button', { name: 'Finish' }).click();
    await expect(page.getByRole('heading', { level: 1, name: 'Home' })).toBeVisible();
  });

  test('only a trusted device keeps its cookie for 30 days', async ({ page, context }) => {
    const cookie = async () => (await context.cookies()).find((one) => one.name === 'abar_admin');
    await signIn(page, 'owner');
    expect(await cookie()).toMatchObject({ httpOnly: true, sameSite: 'Lax', expires: -1 });
    await page.getByRole('button', { name: 'Sign out' }).click();
    await expect(page).toHaveURL('/sign-in');
    expect(await cookie()).toBeUndefined();
    await signIn(page, 'owner', true);
    const days = (((await cookie())?.expires ?? 0) - Date.now() / 1000) / 86_400;
    expect(days).toBeGreaterThan(29);
    expect(days).toBeLessThan(31);
  });
});

test('every page passes', async ({ page }) => {
  await signIn(page, 'owner');
  await checkPage(page);
  for (const path of [
    '/sign-ups',
    '/sign-ups?q=zzz',
    `/sign-ups/${STAND_IN.lead}`,
    '/restaurants',
    `/restaurants/${STAND_IN.restaurant}`,
    `/restaurants/${STAND_IN.deleted}`,
    '/team',
    '/team/changes',
    '/nothing',
  ]) {
    await page.goto(path);
    await expect(page.getByRole('heading', { level: 1 })).toBeVisible();
    await checkPage(page);
  }
});

test('a sign-up is worked on', async ({ page }) => {
  await signIn(page, 'owner');
  await page.getByRole('link', { name: /Example Noodle House/ }).click();
  await expect(page.getByRole('heading', { level: 1, name: 'Example Noodle House' })).toBeVisible();
  expect(await page.content()).not.toContain('asha@example.com');
  await page.getByRole('button', { name: 'Show contact details' }).click();
  await expect(page.getByRole('link', { name: 'asha@example.com' })).toBeVisible();
  await checkPage(page);

  await page.getByRole('button', { name: 'Contacted' }).click();
  await expect(page.getByRole('button', { name: 'Contacted' })).toHaveAttribute(
    'aria-pressed',
    'true',
  );
  await expect(page.getByText('moved Example Noodle House from New to Contacted')).toBeVisible();

  await page.getByLabel('New note').fill('Call on Monday');
  await page.getByRole('button', { name: 'Save note' }).click();
  await expect(page.getByRole('paragraph').filter({ hasText: 'Call on Monday' })).toBeVisible();
  await expect(page.getByLabel('New note')).toHaveValue('');
});

test('an email finds its sign-up and never goes into an address', async ({ page }) => {
  await signIn(page, 'owner');
  const asked: string[] = [];
  page.on('request', (request) => asked.push(request.url()));
  await page.goto('/sign-ups');
  await page.getByRole('searchbox').fill('asha@example.com');
  await page.getByRole('searchbox').press('Enter');
  await expect(page).toHaveURL(`/sign-ups/${STAND_IN.lead}`);
  expect(asked.filter((url) => url.includes('asha'))).toEqual([]);
});

test('a search and a filter narrow the list', async ({ page }) => {
  await signIn(page, 'owner');
  await page.goto('/sign-ups');
  await page.getByRole('searchbox').fill('ottawa');
  await page.getByRole('button', { name: 'Search' }).click();
  await expect(page).toHaveURL('/sign-ups?q=ottawa');
  await expect(page.getByRole('main').getByRole('link', { name: /Noodle/ })).toBeVisible();
  await expect(page.getByRole('main').getByRole('link', { name: /Sample Tacos/ })).toHaveCount(0);
});

test('a risky change asks for a new code, then goes through', async ({ page }) => {
  await signIn(page, 'stale');
  await page.goto(`/restaurants/${STAND_IN.restaurant}`);
  await page.getByRole('button', { name: 'Close for a while' }).click();
  const box = page.getByRole('dialog');
  await expect(box.getByRole('heading', { name: 'Close Test Kitchen A?' })).toBeVisible();
  await checkPage(page);
  await box.getByLabel('A new code from your authenticator app').fill('999999');
  await box.getByRole('button', { name: 'Close it' }).click();
  await expect(box.getByText('That code is not right.')).toBeVisible();
  await box.getByLabel('A new code from your authenticator app').fill(STAND_IN.code);
  await box.getByRole('button', { name: 'Close it' }).click();
  await expect(box).toBeHidden();
  await expect(page.getByText('Closed for a while', { exact: true })).toBeVisible();

  await page.getByRole('button', { name: 'Change how points are earned' }).click();
  await page.getByLabel('Cents a guest spends for 1 point').fill('20');
  await page.getByRole('button', { name: 'Save' }).click();
  await expect(page.getByText('1 point for every 20 cents spent')).toBeVisible();
});

test('erasing a sign-up goes back to the list', async ({ page }) => {
  await signIn(page, 'owner');
  await page.goto(`/sign-ups/${STAND_IN.lead}`);
  await page.getByRole('button', { name: 'Erase sign-up' }).click();
  await page.getByRole('button', { name: 'Erase for good' }).click();
  await expect(page).toHaveURL('/sign-ups');
  await expect(page.getByRole('main').getByRole('link', { name: /Noodle/ })).toHaveCount(0);
});

test('somebody who may only look finds nothing to press', async ({ page }) => {
  await signIn(page, 'viewer');
  for (const path of [`/sign-ups/${STAND_IN.lead}`, `/restaurants/${STAND_IN.restaurant}`]) {
    await page.goto(path);
    await expect(page.getByRole('heading', { level: 1 })).toBeVisible();
    await expect(page.getByRole('main').getByRole('button')).toHaveCount(0);
    await checkPage(page);
  }
  await page.goto('/team');
  await expect(page.getByRole('button', { name: 'Add a person' })).toHaveCount(0);
});

test('people and authenticators are looked after on the Team page', async ({ page }) => {
  await signIn(page, 'owner');
  await page.goto('/team');
  await page.getByRole('button', { name: 'Add a person' }).click();
  await page.getByLabel('Their email').fill('unknown@example.com');
  await page.getByLabel('Their name').fill('Robin Example');
  await page.getByRole('button', { name: 'Add them' }).click();
  await expect(page.getByText('There is no account with that email.')).toBeVisible();
  await page.getByLabel('Their email').fill('robin@example.com');
  await page.getByLabel('Their name').fill('Robin Example');
  await page.getByRole('button', { name: 'Add them' }).click();
  await expect(page.getByRole('heading', { name: 'Robin Example' })).toBeVisible();

  await page.getByRole('button', { name: 'Add an authenticator' }).click();
  await page.getByLabel('Name of the device it is on').fill('Tablet');
  await page.getByLabel('A code from the one you have').fill(STAND_IN.code);
  await page.getByRole('button', { name: 'Show the QR code' }).click();
  await checkPage(page);
  await page.getByLabel('The code it shows now').fill(STAND_IN.code);
  await page.getByRole('button', { name: 'Finish' }).click();
  await expect(page.getByText('Tablet, added')).toBeVisible();
  await expect(page.getByText('You have one authenticator.')).toHaveCount(0);
});
