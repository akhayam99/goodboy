vi.mock('@tauri-apps/api/core', async () =>
  (await import('../../../store/storyHarness')).tauriCoreModuleMock(),
);
vi.mock('@tauri-apps/api/event', async () =>
  (await import('../../../store/storyHarness')).tauriEventModuleMock(),
);
vi.mock('../../../shared/lib/db', async () =>
  (await import('../../../store/storyHarness')).sqliteDbLibModuleMock(),
);

import { getSetting, insertWorkspace, setSetting } from '@goodboy/db';
import type { ProviderId, WorkspaceId } from '@goodboy/types';
import { nextWorkspaceId } from '@goodboy/types/testing';
import { act, cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { afterEach, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
import {
  STORE_IMPORT_TIMEOUT_MS,
  buildStoryWorkspace,
  connectedAnthropicState,
  importStore,
  openStorySqlite,
  resetStoryStore,
  storySqlite,
  voiceTestKit,
  type StoryStore,
} from '../../../store/storyHarness';
import { turnEntryOf } from '../turnEntryOf';
import { turnsStateOf } from '../turnsStateOf';
import { ConsentItem } from './ConsentItem';
import { AssistantReads } from './AssistantReads';
import { CONSENT_READS } from './consentReads';

type SaveParams = {
  readonly allowed: ReadonlyArray<ProviderId>;
  readonly refused?: ReadonlyArray<ProviderId>;
};

const KEY = 'voice.readsMeetings';
const TITLE = 'Fido can read your meetings';
const [READ] = CONSENT_READS;

let store: StoryStore;
let workspaceId: WorkspaceId;
let kit: ReturnType<typeof voiceTestKit>;

const save = ({ allowed, refused = [] }: SaveParams): Promise<void> =>
  setSetting(storySqlite(), KEY, JSON.stringify({ isOn: true, allowed, refused }));

const saved = async (): Promise<unknown> =>
  JSON.parse((await getSetting(storySqlite(), KEY)) ?? 'null');

const addCopilot = (): void => {
  store.setState((state) => ({
    providers: [
      ...state.providers,
      ...state.providers
        .slice(0, 1)
        .map((provider) => ({ ...provider, id: 'copilot' as const, binary: 'copilot' })),
    ],
  }));
};

const renderAccounts = async (): Promise<void> => {
  if (READ === undefined) {
    throw new Error('no read asks for a yes');
  }
  render(<AssistantReads read={READ} workspaceId={workspaceId} />);
  await act(async () => undefined);
};

const theSwitch = () => screen.getByRole<HTMLButtonElement>('switch', { name: TITLE });
const isSwitchOn = () => theSwitch().getAttribute('aria-checked') === 'true';
const isSwitchDisabled = () => theSwitch().disabled;

beforeAll(async () => {
  store = await importStore();
}, STORE_IMPORT_TIMEOUT_MS);

beforeEach(async () => {
  await resetStoryStore();
  const db = await openStorySqlite();
  workspaceId = nextWorkspaceId();
  await insertWorkspace({ db, workspace: buildStoryWorkspace({ id: workspaceId }) });
  kit = voiceTestKit({ store });
  store.setState({ currentWorkspaceId: workspaceId, sessions: [], ...connectedAnthropicState() });
});

afterEach(() => {
  cleanup();
  vi.restoreAllMocks();
});

describe('the switch in Accounts', () => {
  it('is off, says what is read and names who reads it', async () => {
    await renderAccounts();

    await waitFor(() => expect(isSwitchDisabled()).toBe(false));
    expect(isSwitchOn()).toBe(false);
    screen.getByText('Titles, reports, and up to three passages of what was said');
    screen.getByText(/^Read by Claude/);
  });

  it('keeps the providers that were on screen when it was pressed', async () => {
    addCopilot();
    await renderAccounts();
    await waitFor(() => expect(isSwitchDisabled()).toBe(false));

    fireEvent.click(theSwitch());

    await waitFor(() => expect(isSwitchOn()).toBe(true));
    expect(await saved()).toEqual({ isOn: true, allowed: ['anthropic', 'copilot'], refused: [] });
  });

  it('cannot be pressed before the setting is read', () => {
    if (READ === undefined) {
      throw new Error('no read asks for a yes');
    }
    render(<AssistantReads read={READ} workspaceId={workspaceId} />);

    expect(isSwitchDisabled()).toBe(true);
  });

  it('says the providers are being checked, not that none can read', async () => {
    store.setState((state) => ({
      providers: state.providers.map((provider) => ({ ...provider, connection: 'unknown' })),
    }));
    await renderAccounts();

    screen.getByText('Checking your providers.');
    expect(screen.queryByText(/^No connected provider/)).toBeNull();
  });

  it('reads the setting again after a failed read', async () => {
    const { loadSetting } = store.getState();
    await save({ allowed: ['anthropic'] });
    store.setState({
      loadSetting: async () => {
        throw new Error('the database is busy');
      },
    });
    await renderAccounts();
    const retry = await screen.findByRole('button', { name: 'Retry' });
    expect(isSwitchDisabled()).toBe(true);

    store.setState({ loadSetting });
    fireEvent.click(retry);

    await waitFor(() => expect(isSwitchOn()).toBe(true));
    expect(screen.queryByRole('button', { name: 'Retry' })).toBeNull();
  });

  it('can still be turned off when no provider is left to read', async () => {
    await save({ allowed: ['anthropic'] });
    store.setState({ providers: [] });
    await renderAccounts();
    await waitFor(() => expect(isSwitchOn()).toBe(true));

    fireEvent.click(theSwitch());

    await waitFor(() => expect(isSwitchOn()).toBe(false));
  });

  it('asks once about a provider that came later, and keeps the no', async () => {
    await save({ allowed: ['anthropic'] });
    addCopilot();
    await renderAccounts();

    fireEvent.click(await screen.findByRole('button', { name: "Don't allow" }));

    await waitFor(() => expect(screen.queryByRole('button', { name: "Don't allow" })).toBeNull());
    expect(await saved()).toEqual({ isOn: true, allowed: ['anthropic'], refused: ['copilot'] });
    screen.getByText(/Not by Copilot/);
  });

  it('keeps one way back for each provider that was refused, and asks nothing', async () => {
    await save({ allowed: ['anthropic'], refused: ['copilot'] });
    addCopilot();
    await renderAccounts();

    fireEvent.click(await screen.findByRole('button', { name: 'Allow Copilot' }));

    await waitFor(() => expect(screen.queryByRole('button', { name: /^Allow/ })).toBeNull());
    expect(await saved()).toEqual({ isOn: true, allowed: ['anthropic', 'copilot'], refused: [] });
  });

  it('asks no question again when every provider in the order was refused', async () => {
    await save({ allowed: [], refused: ['anthropic', 'copilot'] });
    addCopilot();
    await renderAccounts();

    await screen.findByRole('button', { name: 'Allow Claude' });
    screen.getByRole('button', { name: 'Allow Copilot' });
    expect(screen.queryByRole('button', { name: "Don't allow" })).toBeNull();
    expect(screen.queryByText(/read your meetings too/)).toBeNull();
    screen.getByText('Nobody you allowed is in your order.');
  });

  it('says that nobody allowed is in the order, not that none is connected', async () => {
    await save({ allowed: ['anthropic'] });
    store.setState((state) => ({
      providers: state.providers.map((provider) => ({
        ...provider,
        id: 'copilot' as const,
        binary: 'copilot',
      })),
    }));
    await renderAccounts();

    await screen.findByRole('button', { name: 'Allow Copilot' });
    screen.getByText('Nobody you allowed is in your order.');
    expect(screen.queryByText(/^No connected provider/)).toBeNull();
  });

  it('is still checking while the allowed provider is not read yet', async () => {
    await save({ allowed: ['anthropic'] });
    addCopilot();
    store.setState((state) => ({
      providers: state.providers.map((provider) =>
        provider.id === 'anthropic' ? { ...provider, connection: 'unknown' } : provider,
      ),
    }));
    await renderAccounts();

    await waitFor(() => expect(isSwitchOn()).toBe(true));
    screen.getByText('Checking your providers.');
    expect(screen.queryByText('Nobody you allowed is in your order.')).toBeNull();
  });
});

describe('a provider asked about in the talk', () => {
  const renderAsked = async () => {
    if (READ === undefined) {
      throw new Error('no read asks for a yes');
    }
    const answerAfterConsent = vi.fn(async () => true);
    store.setState({ answerAfterConsent });
    render(
      <ConsentItem
        read={READ}
        turnId="turn-asked"
        workspaceId={workspaceId}
        isAboutProviders
        ports={kit.ports}
      />,
    );
    fireEvent.click(await screen.findByRole('button', { name: "Don't allow" }));
    await waitFor(() => expect(screen.queryByRole('button', { name: "Don't allow" })).toBeNull());
    return answerAfterConsent;
  };

  it('ends at the no when nobody else may read, with no other question', async () => {
    await save({ allowed: [], refused: [] });

    const answerAfterConsent = await renderAsked();

    screen.getByText(
      'No provider you allow can read your meetings now. Accounts shows which ones can.',
    );
    expect(screen.queryByRole('button')).toBeNull();
    expect(answerAfterConsent).not.toHaveBeenCalled();
  });

  it('goes on with the allowed one after a no', async () => {
    await save({ allowed: ['anthropic'] });
    addCopilot();

    const answerAfterConsent = await renderAsked();

    await waitFor(() => expect(answerAfterConsent).toHaveBeenCalledTimes(1));
  });
});

describe('the switch in the talk', () => {
  it('answers the question again only after the yes is saved', async () => {
    if (READ === undefined) {
      throw new Error('no read asks for a yes');
    }
    const answerAfterConsent = vi.fn(async () => true);
    store.setState({ answerAfterConsent });
    render(
      <ConsentItem
        read={READ}
        turnId="turn-asked"
        workspaceId={workspaceId}
        isAboutProviders={false}
        ports={kit.ports}
      />,
    );
    await waitFor(() => expect(isSwitchDisabled()).toBe(false));

    fireEvent.click(theSwitch());

    await waitFor(() => expect(answerAfterConsent).toHaveBeenCalledTimes(1));
    expect(await saved()).toMatchObject({ isOn: true });
  });

  it('says to ask again when the phrase already changed something', async () => {
    if (READ === undefined) {
      throw new Error('no read asks for a yes');
    }
    store.setState(
      turnsStateOf({
        entries: [
          turnEntryOf({
            id: 'turn-asked',
            said: 'set the light theme and tell me what we decided',
            languages: ['en'],
            source: 'typed',
            outcome: 'Asked for a yes',
            status: 'done',
            steps: [
              {
                index: 0,
                commandId: 'theme.set',
                text: 'Set the light theme',
                status: 'done',
                reason: null,
                touched: [],
                inverse: null,
                undoId: null,
              },
            ],
            items: [{ kind: 'consent', read: 'meetings', providers: [] }],
            createdAt: new Date().toISOString(),
            workspaceId,
          }),
        ],
      }),
    );
    render(
      <ConsentItem
        read={READ}
        turnId="turn-asked"
        workspaceId={workspaceId}
        isAboutProviders={false}
        ports={kit.ports}
      />,
    );
    await waitFor(() => expect(isSwitchDisabled()).toBe(false));
    expect(screen.queryByText(/^It is on/)).toBeNull();

    fireEvent.click(theSwitch());

    await screen.findByText('It is on. Ask again about the meeting.');
  });

  it('asks nothing again when the yes could not be saved', async () => {
    if (READ === undefined) {
      throw new Error('no read asks for a yes');
    }
    const answerAfterConsent = vi.fn(async () => true);
    const changePrivateRead = vi.fn(async () => false);
    store.setState({ answerAfterConsent, changePrivateRead });
    render(
      <ConsentItem
        read={READ}
        turnId="turn-asked"
        workspaceId={workspaceId}
        isAboutProviders={false}
        ports={kit.ports}
      />,
    );
    await waitFor(() => expect(isSwitchDisabled()).toBe(false));

    fireEvent.click(theSwitch());

    await waitFor(() => expect(changePrivateRead).toHaveBeenCalledTimes(1));
    await act(async () => undefined);
    expect(answerAfterConsent).not.toHaveBeenCalled();
    expect(isSwitchOn()).toBe(false);
  });
});
