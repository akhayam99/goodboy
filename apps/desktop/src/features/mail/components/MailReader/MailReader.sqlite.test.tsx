// @vitest-environment happy-dom

vi.mock('@tauri-apps/api/core', async () =>
  (await import('../../../../store/storyHarness')).tauriCoreModuleMock(),
);
vi.mock('@tauri-apps/api/event', async () =>
  (await import('../../../../store/storyHarness')).tauriEventModuleMock(),
);
vi.mock('../../../../shared/lib/db', async () =>
  (await import('../../../../store/storyHarness')).sqliteDbLibModuleMock(),
);

import { afterEach, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { insertWorkspace } from '@goodboy/db';
import {
  brandId,
  type MailAccount,
  type MailAccountId,
  type MailMessage,
  type MailText,
  type WorkspaceId,
} from '@goodboy/types';
import { nextWorkspaceId } from '@goodboy/types/testing';
import { ToastProvider } from '../../../../shared/components/Toast';
import {
  STORE_IMPORT_TIMEOUT_MS,
  buildStoryWorkspace,
  importStore,
  openStorySqlite,
  resetStoryStore,
  stubStoryInvoke,
  type StoryStore,
} from '../../../../store/storyHarness';
import { MAIL_NOW, mailMessageOf } from '../../view/testing/mailMessageOf';
import { spannedTextOf } from '../../view/testing/spannedTextOf';
import { MailPage } from '../MailPage';

const WAIT = { timeout: 10_000 };
const BOX: MailAccount = {
  id: brandId<MailAccountId>({ value: 'box-work' }),
  address: 'robin@harborline.example',
  host: 'imap.harborline.example',
  port: 993,
  source: 'imap',
  macId: null,
  createdAt: 10,
};
const LETTER = spannedTextOf({
  pieces: [
    'Can you check it? ',
    { words: 'See the plan', address: 'https://northwind.example/plan' },
  ],
});

let useAppStore: StoryStore;
let harborline: WorkspaceId;

type OpenParams = {
  readonly message: Partial<Omit<MailMessage, 'from' | 'at' | 'uid'>>;
  readonly whole?: MailText;
};

const openMail = async ({ message, whole = LETTER }: OpenParams) => {
  const item = mailMessageOf({
    from: 'nora@northwind.example',
    name: 'Nora Vale',
    subject: 'Can you check the plan?',
    signedBy: 'northwind.example',
    hoursAgo: (MAIL_NOW - Date.now()) / 3_600_000 + 1,
    ...message,
  });
  const list = {
    items: [item],
    failedAccounts: [],
    isCut: false,
    isPartial: false,
    missed: 0,
    sentMissing: [],
    isWaking: false,
    isBusy: false,
    waitMs: 0,
  };
  stubStoryInvoke({
    mail_connect: () => BOX,
    mail_watch: () => undefined,
    mail_list: () => list,
    mail_text: () => whole,
    mail_sender_logo: () => ({ domain: 'x', logo: null }),
  });
  await useAppStore.getState().connectMailAccount({
    workspaceId: harborline,
    request: { address: BOX.address, host: BOX.host, port: 993, password: 'for-tests' },
  });
  render(
    <ToastProvider>
      <MailPage workspaceId={harborline} />
    </ToastProvider>,
  );
  fireEvent.click(await screen.findByRole('button', { name: /^Open Nora Vale/ }, WAIT));
};

beforeAll(async () => {
  useAppStore = await importStore();
}, STORE_IMPORT_TIMEOUT_MS);

beforeEach(async () => {
  await resetStoryStore();
  const db = await openStorySqlite();
  harborline = nextWorkspaceId();
  await insertWorkspace({ db, workspace: buildStoryWorkspace({ id: harborline }) });
  useAppStore.setState({ currentWorkspaceId: harborline });
});

afterEach(() => {
  cleanup();
});

describe('the reader', () => {
  it('draws the links of a cut mail once the whole text is here, and names who signed', async () => {
    await openMail({ message: { text: 'Can you check it? See the', isTextCut: true } });

    await screen.findByRole('button', { name: 'See the plan, northwind.example' }, WAIT);
    screen.getByText('Signed by northwind.example');
    expect(screen.queryByText('northwind.example')).toBeNull();
  });

  it('names no signer and shows the host when the sender is not confirmed', async () => {
    await openMail({
      message: { text: LETTER.text, spans: LETTER.spans, isVerified: false, isReported: false },
    });

    await screen.findByRole('button', { name: 'See the plan, northwind.example' }, WAIT);
    screen.getByText('northwind.example');
    expect(screen.queryByText('Signed by northwind.example')).toBeNull();
  });
});
