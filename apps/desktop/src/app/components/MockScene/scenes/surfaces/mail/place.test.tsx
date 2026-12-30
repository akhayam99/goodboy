// @vitest-environment happy-dom

vi.mock('@tauri-apps/api/event', () => ({ listen: vi.fn(async () => () => undefined) }));

import { afterEach, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
import { cleanup, fireEvent, render, screen, within } from '@testing-library/react';
import {
  STORE_IMPORT_TIMEOUT_MS,
  importStore,
  resetStoryStore,
} from '../../../../../../store/storyHarness';
import { ToastProvider } from '../../../../../../shared/components/Toast';
import { MAIL_PLACE_SCENES } from './place';

const WAIT = { timeout: 15_000 };
const MAC_AGENT = 'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7)';

const onMac = () => vi.spyOn(window.navigator, 'userAgent', 'get').mockReturnValue(MAC_AGENT);

beforeAll(async () => {
  await importStore();
}, STORE_IMPORT_TIMEOUT_MS);

beforeEach(async () => {
  await resetStoryStore();
});

afterEach(() => {
  cleanup();
  vi.restoreAllMocks();
});

describe('the mail scenes', () => {
  it('draws the three zones of the home scene', async () => {
    const Scene = MAIL_PLACE_SCENES['mail-home'];
    render(<Scene />, { wrapper: ToastProvider });

    await screen.findByRole('region', { name: 'For you' }, WAIT);
    screen.getByRole('region', { name: 'Good to know' });
    screen.getByRole('region', { name: 'Put away' });
  });

  it('opens a mail from the open scene', async () => {
    const Scene = MAIL_PLACE_SCENES['mail-open'];
    render(<Scene />, { wrapper: ToastProvider });

    await screen.findByRole('heading', { name: 'Refund rounding on two invoices' }, WAIT);
  });

  it.each([
    ['mail-task', 'Draft by Claude, from this mail'],
    ['mail-task-made', 'LED-12 is created'],
  ] as const)('opens the task of %s', async (id, text) => {
    const Scene = MAIL_PLACE_SCENES[id];
    render(<Scene />, { wrapper: ToastProvider });

    await screen.findByText(text, undefined, WAIT);
  });

  it('opens a mail no agent reads with its real subject', async () => {
    const Scene = MAIL_PLACE_SCENES['mail-locked'];
    render(<Scene />, { wrapper: ToastProvider });

    await screen.findByRole('heading', { name: 'Your December search performance' }, WAIT);
    screen.getByText('No agent reads this mail');
    screen.getByText('Your site had 120 clicks in December.');
    expect(screen.queryByRole('button', { name: 'Show text' })).toBeNull();
    expect(screen.queryByRole('region', { name: 'Next step' })).toBeNull();
  });

  it('keeps a mail with a code closed and its subject hidden', async () => {
    const Scene = MAIL_PLACE_SCENES['mail-closed'];
    render(<Scene />, { wrapper: ToastProvider });

    await screen.findByRole('button', { name: 'Show text' }, WAIT);
    expect(screen.queryByText(/482913/)).toBeNull();
  });

  it.each([
    ['mail-letter', 'What you bought'],
    ['mail-letter-plain', 'New year, new notes'],
    ['mail-letter-notice', 'Italiano'],
    ['mail-letter-offer', 'Made for you'],
    ['mail-letter-warning', 'Made for you'],
    ['mail-letter-question', 'What you bought'],
  ] as const)('opens the mail of %s', async (id, name) => {
    const Scene = MAIL_PLACE_SCENES[id];
    render(<Scene />, { wrapper: ToastProvider });

    await screen.findByRole('heading', { name }, WAIT);
  });

  it('offers the mail of this Mac in the connect scene', async () => {
    onMac();
    const Scene = MAIL_PLACE_SCENES['mail-connect'];
    render(<Scene />, { wrapper: ToastProvider });

    await screen.findByRole('button', { name: 'Use the mail of this Mac' }, WAIT);
    screen.getByRole('button', { name: 'Gmail' });
  });

  it.each([
    ['mail-connect-address', 'Type your Gmail address'],
    ['mail-connect-work', 'For a work or school account, your organization decides.'],
    ['mail-connect-make', 'A password only for Goodboy, to delete any time.'],
    ['mail-connect-reasons', '2-Step Verification is off'],
    ['mail-connect-paste', 'Paste it here'],
    ['mail-connect-trying', 'Trying…'],
    ['mail-connect-refused', 'Google refused this password'],
    ['mail-connect-other', 'Check the server'],
    ['mail-connected', 'The last 30 days come in now.'],
    ['mail-moved', 'Now read without the Mail app.'],
  ] as const)('draws the step of %s', async (id, text) => {
    onMac();
    const Scene = MAIL_PLACE_SCENES[id];
    render(<Scene />, { wrapper: ToastProvider });

    await screen.findByText(text, undefined, WAIT);
  });

  it('lists the accounts of this Mac with a switch each, until Done', async () => {
    onMac();
    const Scene = MAIL_PLACE_SCENES['mail-accounts-three'];
    render(<Scene />, { wrapper: ToastProvider });

    const region = await screen.findByRole('region', { name: 'Accounts of this Mac' }, WAIT);
    expect(within(region).getAllByRole('switch', { checked: true })).toHaveLength(3);
    fireEvent.click(within(region).getByRole('button', { name: 'Done' }));

    expect(screen.queryByRole('region', { name: 'Accounts of this Mac' })).toBeNull();
  });

  it('says Mail is still loading, and never that nothing needs you', async () => {
    onMac();
    const Scene = MAIL_PLACE_SCENES['mail-waking'];
    render(<Scene />, { wrapper: ToastProvider });

    await screen.findByText('Mail is still loading your messages.', {}, WAIT);
    expect(screen.queryByRole('region', { name: 'For you' })).toBeNull();
  });

  it('says Mail has no account in its scene', async () => {
    onMac();
    const Scene = MAIL_PLACE_SCENES['mail-connect-none'];
    render(<Scene />, { wrapper: ToastProvider });

    await screen.findByRole('button', { name: 'Open Internet Accounts' }, WAIT);
  });

  it('says macOS refused in its scene', async () => {
    onMac();
    const Scene = MAIL_PLACE_SCENES['mail-connect-denied'];
    render(<Scene />, { wrapper: ToastProvider });

    await screen.findByRole('button', { name: 'Open System Settings' }, WAIT);
  });
});
