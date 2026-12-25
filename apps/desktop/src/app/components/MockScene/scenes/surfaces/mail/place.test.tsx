// @vitest-environment happy-dom

vi.mock('@tauri-apps/api/event', () => ({ listen: vi.fn(async () => () => undefined) }));

import { afterEach, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
import { cleanup, render, screen } from '@testing-library/react';
import {
  STORE_IMPORT_TIMEOUT_MS,
  importStore,
  resetStoryStore,
} from '../../../../../../store/storyHarness';
import { ToastProvider } from '../../../../../../shared/components/Toast';
import { MAIL_PLACE_SCENES } from './place';

const WAIT = { timeout: 15_000 };

beforeAll(async () => {
  await importStore();
}, STORE_IMPORT_TIMEOUT_MS);

beforeEach(async () => {
  await resetStoryStore();
});

afterEach(() => {
  cleanup();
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

    await screen.findByRole('button', { name: 'Back to Mail' }, WAIT);
    screen.getByRole('heading', { name: 'Refund rounding on two invoices' });
  });

  it('asks to connect in the connect scene', async () => {
    const Scene = MAIL_PLACE_SCENES['mail-connect'];
    render(<Scene />, { wrapper: ToastProvider });

    await screen.findByRole('form', { name: 'Connect a mailbox' }, WAIT);
  });
});
