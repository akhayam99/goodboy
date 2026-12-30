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
import { act, cleanup, fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import { insertWorkspace } from '@goodboy/db';
import {
  brandId,
  type MailAccount,
  type MailAccountId,
  type MailMessage,
  type MailText,
  type MailWhole,
  type WorkspaceId,
} from '@goodboy/types';
import { nextWorkspaceId } from '@goodboy/types/testing';
import { ToastProvider } from '../../../../shared/components/Toast';
import {
  STORE_IMPORT_TIMEOUT_MS,
  buildStoryWorkspace,
  connectedAnthropicState,
  importStore,
  openStorySqlite,
  resetStoryStore,
  stubStoryInvoke,
  type StoryStore,
} from '../../../../store/storyHarness';
import { MAIL_NOW, mailMessageOf } from '../../view/testing/mailMessageOf';
import { spannedTextOf } from '../../view/testing/spannedTextOf';
import { taskAnswers } from '../../../tracker-create/testing/taskAnswers';
import { taskBindingOf } from '../../../tracker-create/testing/taskBindingOf';
import { mailReplyDraftOf } from '../../work/mailReplyDraftOf';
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
  readonly whole?: () => MailWhole | Promise<MailWhole>;
  readonly answers?: Readonly<Record<string, unknown>>;
};

type WholeParams = {
  readonly text?: MailText;
  readonly formatted?: MailText | null;
  readonly undrawn?: string | null;
};

const PLAIN: MailText = { text: 'Glued words of a notice.', spans: null, isTextCut: false };
const reads = vi.fn();
const prompts = vi.fn<(prompt: string) => void>();

const wholeOf = ({
  text = PLAIN,
  formatted = null,
  undrawn = null,
}: WholeParams = {}): MailWhole => ({
  text,
  formatted,
  undrawn,
  linkHosts: ['northwind.example'],
});

const openMail = async ({
  message,
  whole = () => wholeOf({ text: LETTER }),
  answers = {},
}: OpenParams) => {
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
    listedAt: null,
  };
  stubStoryInvoke({
    mail_connect: () => BOX,
    mail_watch: () => undefined,
    mail_list: () => list,
    mail_text: () => {
      reads();
      return whole();
    },
    mail_sender_logo: () => ({ domain: 'x', logo: null }),
    summarize_session: ({ args }: { readonly args: { readonly userMessage: string } }) => {
      prompts(args.userMessage);
      const result = JSON.stringify({ answer: 'A check.', isReplyAsked: false });
      return {
        stdout: JSON.stringify({ type: 'result', subtype: 'success', result }),
        stderr: '',
        exitCode: 0,
      };
    },
    ...answers,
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
  return item;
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
  reads.mockClear();
  prompts.mockClear();
});

describe('a task from a mail', () => {
  const ID = 'plan-7@northwind.example';
  const LINK = 'message:%3Cplan-7%40northwind.example%3E';
  const TO = [BOX.address];

  beforeEach(() => {
    useAppStore.setState({
      ...connectedAnthropicState(),
      githubStatus: null,
      githubWorkspaceStatus: { [harborline]: null },
      workspaceIntegrations: {
        [harborline]: [taskBindingOf({ provider: 'linear', workspaceId: harborline })],
      },
    });
  });

  it('says it ends with the link of the mail and sends it, without its codes', async () => {
    const sent: Array<unknown> = [];
    await openMail({
      message: {
        id: ID,
        to: TO,
        text: 'Refunds are off. key ghp_a1B2c3D4e5a1B2c3D4e5a1B2c3D4e5a1B2c3',
      },
      whole: () => wholeOf({ text: { ...PLAIN, text: 'Refunds are off.' } }),
      answers: {
        ...taskAnswers,
        summarize_session: ({ args }: { readonly args: { readonly userMessage: string } }) => {
          prompts(args.userMessage);
          return taskAnswers.summarize_session();
        },
        linear_create_issue: (args: unknown) => {
          sent.push(args);
          return taskAnswers.linear_create_issue();
        },
      },
    });
    fireEvent.click(await screen.findByRole('button', { name: 'Create a task' }, WAIT));

    await screen.findByText('Draft by Claude, from this mail', undefined, WAIT);
    screen.getByText('Link to this mail');
    expect(prompts.mock.calls[0]?.[0]).toContain('Refunds are off.');
    expect(prompts.mock.calls[0]?.[0]).not.toContain('ghp_');
    fireEvent.click(screen.getByRole('combobox', { name: 'Team' }));
    fireEvent.click(await screen.findByRole('option', { name: 'Ledger' }, WAIT));
    const create = screen.getByRole('button', { name: 'Create in Linear' });
    await waitFor(() => expect(create).toHaveProperty('disabled', false), WAIT);
    fireEvent.click(create);

    await screen.findByText('LED-12 is created', undefined, WAIT);
    expect(screen.queryByRole('button', { name: 'Share it in the thread' })).toBeNull();
    expect(sent).toEqual([
      expect.objectContaining({
        workspaceId: harborline,
        draft: expect.objectContaining({
          source: LINK,
          body: expect.stringContaining(`\n\n${LINK}\n\n*Written by Goodboy*`),
        }),
      }),
    ]);
  });

  it('offers none for a mail with no Message-ID', async () => {
    await openMail({ message: { id: 'uid:inbox:1', to: TO, text: 'Can you check?' } });

    await screen.findByRole('textbox', { name: 'Ask about this mail' }, WAIT);
    expect(screen.queryByRole('button', { name: 'Create a task' })).toBeNull();
  });
});

describe('the reader', () => {
  it('draws the links of a cut mail once the whole text is here, and names who signed', async () => {
    await openMail({ message: { text: 'Can you check it? See the', isTextCut: true } });

    await screen.findByRole('button', { name: 'See the plan, northwind.example' }, WAIT);
    screen.getByText('Signed by northwind.example');
    expect(screen.queryByText('northwind.example')).toBeNull();
  });

  it('draws the formatted part, and gives the plain one to everyone else', async () => {
    const item = await openMail({
      message: { text: PLAIN.text, hasFormatted: true },
      whole: () =>
        wholeOf({ formatted: spannedTextOf({ pieces: [{ title: 'Notice' }, '\n\nWords.'] }) }),
    });

    await screen.findByRole('heading', { name: 'Notice' }, WAIT);
    expect(screen.queryByText(PLAIN.text)).toBeNull();
    const kept = useAppStore.getState().mailInboxes[harborline]?.list?.items[0];
    expect(kept?.text).toBe(item.text);
    await useAppStore.getState().loadMail({ workspaceId: harborline, canOpenMail: false });
    await screen.findByRole('heading', { name: 'Notice' }, WAIT);
    expect(reads).toHaveBeenCalledTimes(1);
  });

  it.each([
    ['a code', 'Your verification code is 482913.'],
    ['a sign-in link', 'Click to sign in: https://northwind.example/login?token=a81f02c9d7'],
  ])('closes the mail everywhere when only the formatted part holds %s', async (_, text) => {
    const item = await openMail({
      message: { text: PLAIN.text, hasFormatted: true },
      whole: () => wholeOf({ formatted: { text, spans: [], isTextCut: false } }),
    });

    await screen.findByText('This mail holds a code', undefined, WAIT);
    expect(screen.queryByText(text)).toBeNull();
    expect(screen.queryByText(item.subject)).toBeNull();
    expect(screen.queryByRole('button', { name: 'Draft a reply' })).toBeNull();
    await useAppStore.getState().loadMail({ workspaceId: harborline, canOpenMail: false });
    screen.getByText('This mail holds a code');
    const params = { workspaceId: harborline, mails: [item], turns: [], freeTime: null };
    expect((await mailReplyDraftOf(params)).isOk).toBe(false);
    fireEvent.click(screen.getByRole('button', { name: 'Show text' }));
    await screen.findByText(text.split(' ')[0] ?? '', { exact: false, selector: 'span' }, WAIT);
  });

  it('closes the mail when the formatted part that is not drawn holds a code', async () => {
    const undrawn = 'Your verification code is 482913.';
    const item = await openMail({
      message: { text: PLAIN.text, hasFormatted: true },
      whole: () => wholeOf({ undrawn }),
    });

    await screen.findByText('This mail holds a code', undefined, WAIT);
    const params = { workspaceId: harborline, mails: [item], turns: [], freeTime: null };
    expect((await mailReplyDraftOf(params)).isOk).toBe(false);
    fireEvent.click(screen.getByRole('button', { name: 'Show text' }));
    await screen.findByText(PLAIN.text, undefined, WAIT);
    expect(screen.queryByText(undrawn)).toBeNull();
  });

  it('keeps a mail open and away from agents when the formatted part only might hold a code', async () => {
    const jobs = [1, 2, 3, 4]
      .map((index) => `https://northwind.example/view/42${index}?otpToken=MTk0${index}f8`)
      .join('\n');
    const item = await openMail({
      message: { text: PLAIN.text, hasFormatted: true },
      whole: () =>
        wholeOf({ formatted: { text: `Four new notes.\n\n${jobs}`, spans: [], isTextCut: false } }),
    });

    await screen.findByText('No agent reads this mail', undefined, WAIT);
    screen.getByRole('heading', { name: item.subject });
    screen.getByText('Four new notes.');
    expect(screen.queryByRole('button', { name: 'Show text' })).toBeNull();
    expect(screen.queryByRole('button', { name: 'Draft a reply' })).toBeNull();
    await useAppStore.getState().loadMail({ workspaceId: harborline, canOpenMail: false });
    screen.getByText('No agent reads this mail');
    const params = { workspaceId: harborline, mails: [item], turns: [], freeTime: null };
    expect((await mailReplyDraftOf(params)).isOk).toBe(false);
  });

  it('keeps the stricter lock when a later answer is milder', async () => {
    const message = mailMessageOf({ from: 'nora@northwind.example' });
    const { sealMail } = useAppStore.getState();
    sealMail({ message, lock: 'possible' });
    sealMail({ message, lock: 'certain' });
    sealMail({ message, lock: 'possible' });

    expect(Object.values(useAppStore.getState().mailSealed)).toEqual(['certain']);
  });

  it('closes a cut mail when its end holds a code', async () => {
    await openMail({
      message: { text: 'Hello Robin, here', isTextCut: true },
      whole: () =>
        wholeOf({ text: { ...PLAIN, text: 'Hello Robin, here is your access code: 482913' } }),
    });

    await screen.findByText('This mail holds a code', undefined, WAIT);
  });

  it('draws the plain part and says so when the formatted one does not come', async () => {
    await openMail({
      message: { text: PLAIN.text, hasFormatted: true },
      whole: () => Promise.reject(new Error('Mail is busy')),
    });

    await screen.findByText(PLAIN.text, undefined, WAIT);
    screen.getByText("Couldn't read the formatted mail. Mail is busy");
  });

  describe('when the answer is slow', () => {
    const NOTICE = spannedTextOf({ pieces: [{ title: 'Notice' }] });
    const DOCK = { name: 'Next step' };

    type SlowParams = { readonly message: OpenParams['message'] & { readonly text: string } };

    const openSlow = async ({ message }: SlowParams) => {
      let answer: (whole: MailWhole) => void = () => undefined;
      let fail: (error: Error) => void = () => undefined;
      holdWaits();
      await openMail({
        message,
        whole: () =>
          new Promise<MailWhole>((resolve, reject) => {
            answer = resolve;
            fail = reject;
          }),
      });
      await screen.findByRole('status', { name: 'Reading this mail' }, WAIT);
      expect(document.body.textContent).not.toContain(message.text);
      return {
        wait: () => act(async () => waits.forEach((run) => run())),
        answer: (whole: MailWhole) => act(async () => answer(whole)),
        fail: () => act(async () => fail(new Error('no answer'))),
      };
    };

    const LONGEST_MS = 6000;
    const waits = new Map<number, () => void>();
    const wait = globalThis.setTimeout;
    const stop = globalThis.clearTimeout;

    const holdWaits = () => {
      vi.spyOn(globalThis, 'setTimeout').mockImplementation((run, ms) => {
        const id = wait(() => (typeof run === 'function' ? run() : undefined), ms);
        if (ms === LONGEST_MS && typeof run === 'function') {
          stop(id);
          waits.set(Number(id), () => run());
        }
        return id;
      });
      vi.spyOn(globalThis, 'clearTimeout').mockImplementation((id) => {
        waits.delete(Number(id));
        stop(id);
      });
    };

    afterEach(() => {
      waits.clear();
      vi.restoreAllMocks();
    });

    it('draws the plain part after a while and never changes it', async () => {
      const slow = await openSlow({
        message: { to: [BOX.address], text: 'Can you check?', hasFormatted: true },
      });

      await slow.wait();
      await screen.findByText('Can you check?', undefined, WAIT);
      expect(screen.queryByRole('region', DOCK)).toBeNull();

      await slow.answer(wholeOf({ formatted: NOTICE }));
      await screen.findByRole('region', DOCK, WAIT);
      screen.getByText('Can you check?');
      expect(screen.queryByRole('heading', { name: 'Notice' })).toBeNull();
    });

    it('sends a question with the text on screen and not the late one', async () => {
      useAppStore.setState(connectedAnthropicState());
      const slow = await openSlow({
        message: { to: [BOX.address], text: 'Can you check?', hasFormatted: true },
      });
      await slow.wait();
      await slow.answer(wholeOf({ formatted: NOTICE }));
      const dock = within(await screen.findByRole('region', DOCK, WAIT));

      const box = dock.getByRole('textbox', { name: 'Ask about this mail' });
      fireEvent.change(box, { target: { value: 'What do they want?' } });
      fireEvent.keyDown(box, { key: 'Enter' });
      await screen.findByText('A check.', undefined, WAIT);

      expect(prompts).toHaveBeenCalledTimes(1);
      expect(prompts.mock.calls[0]?.[0]).toContain('Can you check?\n');
      expect(prompts.mock.calls[0]?.[0]).not.toContain('Notice');
    });

    it('keeps the formatted part when the wait ends after the answer', async () => {
      const slow = await openSlow({
        message: { to: [BOX.address], text: 'Can you check?', hasFormatted: true },
      });

      await slow.answer(wholeOf({ formatted: NOTICE }));
      await screen.findByRole('heading', { name: 'Notice' }, WAIT);
      await slow.wait();
      screen.getByRole('heading', { name: 'Notice' });
    });

    it('closes the mail when the late answer holds a code', async () => {
      const slow = await openSlow({
        message: { to: [BOX.address], text: 'Can you check?', hasFormatted: true },
      });

      await slow.wait();
      await screen.findByText('Can you check?', undefined, WAIT);
      await slow.answer(
        wholeOf({
          formatted: { text: 'Your verification code is 914220.', spans: null, isTextCut: false },
        }),
      );
      await screen.findByRole('heading', { name: 'A code or a sign-in link' }, WAIT);
      expect(screen.queryByText('Can you check?')).toBeNull();
      expect(screen.queryByRole('region', DOCK)).toBeNull();
    });

    it('offers the job once the read has failed', async () => {
      const slow = await openSlow({
        message: { to: [BOX.address], text: 'Can you check?', hasFormatted: true },
      });

      await slow.wait();
      expect(screen.queryByRole('region', DOCK)).toBeNull();
      await slow.fail();
      await screen.findByRole('region', DOCK, WAIT);
      await screen.findByText('Can you check?', undefined, WAIT);
    });

    it('lets a cut text only grow', async () => {
      const slow = await openSlow({
        message: { to: [BOX.address], text: 'Can you check?', isTextCut: true },
      });

      await slow.wait();
      await screen.findByText(/Can you check\?/, undefined, WAIT);
      await slow.answer(
        wholeOf({
          text: { text: 'Can you check?\n\nThe end of it.', spans: null, isTextCut: false },
        }),
      );
      await screen.findByText('The end of it.', undefined, WAIT);
      screen.getByText('Can you check?');
    });

    it('goes on from a cut text that ends inside a word', async () => {
      const slow = await openSlow({
        message: { to: [BOX.address], text: 'Can you come to the caf&eac', isTextCut: true },
      });

      await slow.wait();
      await screen.findByText(/caf&eac/, undefined, WAIT);
      await slow.answer(
        wholeOf({
          text: { text: 'Can you come to the caf\u00e9 at noon?', spans: null, isTextCut: false },
        }),
      );
      await screen.findByText('Can you come to the caf\u00e9 at noon?', undefined, WAIT);
    });

    it('takes the late answer when the plain part is blank', async () => {
      const slow = await openSlow({
        message: { to: [BOX.address], text: ' \n ', hasFormatted: true },
      });

      await slow.wait();
      await slow.answer(wholeOf({ formatted: NOTICE }));
      await screen.findByRole('heading', { name: 'Notice' }, WAIT);
    });
  });

  it.each([
    ['is not known', false],
    ['failed', true],
  ])('names no signer and shows the host when the signature %s', async (_, isReported) => {
    await openMail({
      message: { text: LETTER.text, spans: LETTER.spans, isVerified: false, isReported },
    });

    await screen.findByRole('button', { name: 'See the plan, northwind.example' }, WAIT);
    screen.getByText('northwind.example');
    expect(screen.queryByText('Signed by northwind.example')).toBeNull();
  });
});

describe('the text of a mail', () => {
  it('says that a mail holds no text, and gives no size it does not know', async () => {
    const files = [
      { name: 'plan.jpg', mimeType: 'image/jpeg', size: 0 },
      { name: 'terms.pdf', mimeType: 'application/pdf', size: 2048 },
    ];
    await openMail({ message: { text: '', attachments: files } });

    await screen.findByText('This mail has no text', undefined, WAIT);
    screen.getByText('Not opened');
    screen.getByText('2.0 KB, not opened');
  });

  it('never says that there is no text when it holds back what the sender wrote', async () => {
    await openMail({
      message: { text: '', hasFormatted: true },
      whole: () => wholeOf({ text: { ...PLAIN, text: '' }, undrawn: 'Words nobody can judge.' }),
    });

    await screen.findByText("This mail can't be shown here", undefined, WAIT);
    expect(screen.queryByText('This mail has no text')).toBeNull();
  });

  it('lets each paragraph run in the direction it is written', async () => {
    await openMail({
      message: { text: 'Can you check it?\n\n\u0645\u0631\u062d\u0628\u0627\u060c' },
    });

    const line = await screen.findByText('\u0645\u0631\u062d\u0628\u0627\u060c', undefined, WAIT);
    expect(line.closest('[dir]')?.getAttribute('dir')).toBe('auto');
  });
});
