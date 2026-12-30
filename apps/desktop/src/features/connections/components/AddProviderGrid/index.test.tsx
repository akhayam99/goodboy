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
import { cleanup, render, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { listAcpAgents } from '@goodboy/db/acp-agent';
import {
  STORE_IMPORT_TIMEOUT_MS,
  importStore,
  openStorySqlite,
  resetStoryStore,
  storySqlite,
  stubStoryInvoke,
  type StoryStore,
} from '../../../../store/storyHarness';
import { RoutingPicker } from '../../../../shared/components/RoutingPicker';
import { AcpAgentRow } from '../AcpAgents/AcpAgentRow';
import type { AcpProbeResult } from '../AcpAgents/probeAcpAgent';
import { AddProviderGrid } from './index';

let useAppStore: StoryStore;
let answer: AcpProbeResult = { kind: 'ok', agentName: null };
const probed: Array<unknown> = [];
const customProbed: Array<unknown> = [];

type ListParams = {
  readonly ids: ReadonlyArray<string>;
  readonly total?: number;
  readonly isKeyChecked?: boolean;
};

const listOf = ({ ids, total = ids.length, isKeyChecked = true }: ListParams) => ({
  kind: 'ok',
  host: 'llm.harborline.dev',
  models: ids.map((id) => ({ id })),
  total,
  isKeyChecked,
});

beforeAll(async () => {
  useAppStore = await importStore();
}, STORE_IMPORT_TIMEOUT_MS);

beforeEach(async () => {
  await resetStoryStore();
  await openStorySqlite();
  answer = { kind: 'ok', agentName: null };
  probed.length = 0;
  customProbed.length = 0;
  stubStoryInvoke({
    custom_provider_probe: (args: Record<string, unknown>) => {
      customProbed.push(args);
      return listOf({ ids: ['harbor-large'] });
    },
    secret_set: null,
    acp_agent_probe: (args: Record<string, unknown>) => {
      probed.push(args);
      return answer;
    },
  });
  useAppStore.setState({ refreshProviders: vi.fn(async () => undefined) });
  await useAppStore.getState().loadAcpAgents();
});

afterEach(cleanup);

const Section = () => {
  const agents = useAppStore((state) => state.acpAgents);
  return (
    <>
      <ul aria-label="Custom agents">
        {agents.map((agent) => (
          <AcpAgentRow key={agent.id} agent={agent} />
        ))}
      </ul>
      <AddProviderGrid setup={[]} />
    </>
  );
};

type AddParams = {
  readonly kind: 'Coding agents' | 'Models with a key' | 'Models on this Mac' | 'Something else';
  readonly name: string;
};

const renderSection = () => render(<Section />);

const openKind = async ({ kind }: Pick<AddParams, 'kind'>) => {
  await userEvent.click(
    within(screen.getByRole('group', { name: kind })).getByRole('button', {
      name: new RegExp(`^${kind}`),
    }),
  );
};

const add = async ({ kind, name }: AddParams) => {
  await openKind({ kind });
  await userEvent.click(screen.getByRole('button', { name: `Add ${name}` }));
};

const checkCustomApi = async () => {
  await add({ kind: 'Something else', name: 'Custom API' });
  await userEvent.type(screen.getByRole('textbox', { name: 'Name' }), 'Harborline gateway');
  await userEvent.type(
    screen.getByRole('textbox', { name: 'Base URL' }),
    'https://llm.harborline.dev/v1',
  );
  await userEvent.type(screen.getByLabelText('API key'), 'acme-test-key');
  await userEvent.click(screen.getByRole('button', { name: 'Check connection' }));
};

const fill = async () => {
  await add({ kind: 'Something else', name: 'Custom agent' });
  await userEvent.type(screen.getByRole('textbox', { name: 'Name' }), 'Northwind agent');
  await userEvent.type(screen.getByRole('textbox', { name: 'Command' }), 'notify-relay');
  await userEvent.type(screen.getByRole('textbox', { name: 'Arguments' }), '--stdio');
};

describe('Add a provider, agents', () => {
  it('says what it takes, then tests the agent and adds it with its initial as the mark', async () => {
    renderSection();
    await fill();
    await userEvent.click(screen.getByRole('button', { name: 'Check connection' }));
    await userEvent.click(await screen.findByRole('button', { name: 'Add agent' }));

    await waitFor(() => expect(screen.queryByRole('form', { name: 'Add an agent' })).toBeNull());
    expect(probed).toEqual([{ command: 'notify-relay', args: ['--stdio'] }]);
    screen.getByText('Northwind agent');
    screen.getByText('notify-relay --stdio');
    within(screen.getByRole('list', { name: 'Custom agents' })).getByText('N');
    expect(await listAcpAgents({ db: storySqlite() })).toHaveLength(1);
  });

  it('refuses an agent that never asks, saves nothing, and lets the user try again', async () => {
    answer = { kind: 'neverAsks' };
    renderSection();
    await fill();

    await userEvent.click(screen.getByRole('button', { name: 'Check connection' }));
    await screen.findByText(/never asks before it changes something/);
    expect(screen.queryByRole('button', { name: 'Add agent' })).toBeNull();
    expect(await listAcpAgents({ db: storySqlite() })).toEqual([]);

    answer = { kind: 'ok', agentName: 'Northwind' };
    await userEvent.click(screen.getByRole('button', { name: 'Retry' }));
    await screen.findByRole('button', { name: 'Add agent' });
  });

  it('names a command that was not found, a program that is not an agent and a sign in', async () => {
    renderSection();
    await fill();

    answer = { kind: 'notFound' };
    await userEvent.click(screen.getByRole('button', { name: 'Check connection' }));
    await screen.findByText(/wasn't found on this Mac/);

    answer = { kind: 'notAcp' };
    await userEvent.click(screen.getByRole('button', { name: 'Retry' }));
    await screen.findByText(/doesn't speak the Agent Client Protocol/);

    answer = { kind: 'authRequired', message: 'sign in to Northwind' };
    await userEvent.click(screen.getByRole('button', { name: 'Retry' }));
    await screen.findByText(/needs you to sign in first: sign in to Northwind/);
  });

  it('keeps the form open and shows the error when the save fails, then removes the agent', async () => {
    renderSection();
    await fill();
    await userEvent.click(screen.getByRole('button', { name: 'Check connection' }));
    const original = useAppStore.getState().addAcpAgent;
    useAppStore.setState({
      addAcpAgent: async () => {
        throw new Error('disk full');
      },
    });
    await userEvent.click(await screen.findByRole('button', { name: 'Add agent' }));
    await screen.findByText('disk full');
    expect(useAppStore.getState().acpAgents).toEqual([]);

    useAppStore.setState({ addAcpAgent: original });
    await userEvent.click(screen.getByRole('button', { name: 'Add agent' }));
    await screen.findByText('notify-relay --stdio');

    await userEvent.click(screen.getByRole('button', { name: 'Remove Northwind agent' }));
    const confirm = await waitFor(() => {
      const found = document.querySelector('[data-confirm-action]');
      if (found === null) {
        throw new Error('no confirm button yet');
      }
      return found;
    });
    await userEvent.click(confirm);
    await waitFor(() => expect(useAppStore.getState().acpAgents).toEqual([]));
    expect(await listAcpAgents({ db: storySqlite() })).toEqual([]);
  });

  it('offers Grok Build prefilled, names the install and the sign in, then adds it once', async () => {
    renderSection();
    await add({ kind: 'Coding agents', name: 'Grok Build' });
    expect(screen.getByRole('textbox', { name: 'Name' })).toBe(
      screen.getByDisplayValue('Grok Build'),
    );
    expect(screen.getByRole('textbox', { name: 'Command' })).toBe(screen.getByDisplayValue('grok'));
    expect(screen.getByRole('textbox', { name: 'Arguments' })).toBe(
      screen.getByDisplayValue('agent stdio'),
    );

    answer = { kind: 'notFound' };
    await userEvent.click(screen.getByRole('button', { name: 'Check connection' }));
    await screen.findByText(/Grok Build isn't installed on this Mac/);
    screen.getByText(/curl -fsSL https:\/\/x\.ai\/cli\/unified\/install\.sh \| bash/);

    answer = { kind: 'authRequired', message: 'Authentication required' };
    await userEvent.click(screen.getByRole('button', { name: 'Retry' }));
    await screen.findByText(/Grok Build needs you to sign in first. Run grok login/);
    expect(await listAcpAgents({ db: storySqlite() })).toEqual([]);

    answer = { kind: 'ok', agentName: 'Grok Build' };
    await userEvent.click(screen.getByRole('button', { name: 'Retry' }));
    await userEvent.click(await screen.findByRole('button', { name: 'Add agent' }));

    await screen.findByText('grok agent stdio');
    expect(probed.at(-1)).toEqual({ command: 'grok', args: ['agent', 'stdio'] });
    expect(screen.queryByRole('button', { name: 'Add Grok Build' })).toBeNull();
    within(screen.getByRole('list', { name: 'Custom agents' })).getByText('G');
    expect(await listAcpAgents({ db: storySqlite() })).toHaveLength(1);
  });

  it('offers Droid in its protocol mode, names the install and the login step, then adds it once', async () => {
    renderSection();
    await add({ kind: 'Coding agents', name: 'Droid' });
    expect(screen.getByRole('textbox', { name: 'Name' })).toBe(screen.getByDisplayValue('Droid'));
    expect(screen.getByRole('textbox', { name: 'Command' })).toBe(
      screen.getByDisplayValue('droid'),
    );
    expect(screen.getByRole('textbox', { name: 'Arguments' })).toBe(
      screen.getByDisplayValue('exec --output-format acp'),
    );

    answer = { kind: 'notFound' };
    await userEvent.click(screen.getByRole('button', { name: 'Check connection' }));
    await screen.findByText(/Droid isn't installed on this Mac/);
    screen.getByText(/curl -fsSL https:\/\/app\.factory\.ai\/cli \| sh/);

    answer = { kind: 'authRequired', message: 'Authentication required' };
    await userEvent.click(screen.getByRole('button', { name: 'Retry' }));
    await screen.findByText(
      /Droid needs you to sign in first. Run droid in a terminal and type \/login, then try again/,
    );
    expect(await listAcpAgents({ db: storySqlite() })).toEqual([]);

    answer = { kind: 'ok', agentName: 'Droid' };
    await userEvent.click(screen.getByRole('button', { name: 'Retry' }));
    await userEvent.click(await screen.findByRole('button', { name: 'Add agent' }));

    await screen.findByText('droid exec --output-format acp');
    expect(probed.at(-1)).toEqual({
      command: 'droid',
      args: ['exec', '--output-format', 'acp'],
    });
    expect(screen.queryByRole('button', { name: 'Add Droid' })).toBeNull();
    screen.getByRole('button', { name: 'Add Grok Build' });
    expect(await listAcpAgents({ db: storySqlite() })).toHaveLength(1);
  });

  it('offers Kimi Code in its protocol mode, names the install and the login, then adds it once', async () => {
    renderSection();
    await add({ kind: 'Coding agents', name: 'Kimi Code' });
    expect(screen.getByRole('textbox', { name: 'Name' })).toBe(
      screen.getByDisplayValue('Kimi Code'),
    );
    expect(screen.getByRole('textbox', { name: 'Command' })).toBe(screen.getByDisplayValue('kimi'));
    expect(screen.getByRole('textbox', { name: 'Arguments' })).toBe(
      screen.getByDisplayValue('acp'),
    );

    answer = { kind: 'notFound' };
    await userEvent.click(screen.getByRole('button', { name: 'Check connection' }));
    await screen.findByText(/Kimi Code isn't installed on this Mac/);
    screen.getByText(/npm install -g @moonshot-ai\/kimi-code/);

    answer = { kind: 'authRequired', message: 'Authentication required' };
    await userEvent.click(screen.getByRole('button', { name: 'Retry' }));
    await screen.findByText(
      /Kimi Code needs you to sign in first. Run kimi login in a terminal, then try again/,
    );
    expect(await listAcpAgents({ db: storySqlite() })).toEqual([]);

    answer = { kind: 'ok', agentName: 'Kimi Code' };
    await userEvent.click(screen.getByRole('button', { name: 'Retry' }));
    await userEvent.click(await screen.findByRole('button', { name: 'Add agent' }));

    await screen.findByText('kimi acp');
    expect(probed.at(-1)).toEqual({ command: 'kimi', args: ['acp'] });
    expect(screen.queryByRole('button', { name: 'Add Kimi Code' })).toBeNull();
    within(screen.getByRole('list', { name: 'Custom agents' })).getByText('K');
    expect(await listAcpAgents({ db: storySqlite() })).toHaveLength(1);
  });
});

describe('Add a provider, tiles', () => {
  it('offers four kinds with their count, and the tiles of the one you open', async () => {
    renderSection();
    const section = screen.getByRole('region', { name: 'Add an agent' });
    expect(
      within(section)
        .getAllByRole('group')
        .map((group) => group.textContent),
    ).toEqual([
      'Coding agentsWith their own app7',
      'Models with a keyBilled per token9',
      'Models on this MacNo key2',
      'Something elseYour own address or command2',
    ]);
    expect(within(section).queryByRole('button', { name: /^Add / })).toBeNull();

    await openKind({ kind: 'Models on this Mac' });
    expect(
      within(section)
        .getAllByRole('button', { name: /^Add / })
        .map((button) => button.getAttribute('aria-label')),
    ).toEqual(['Add Ollama', 'Add LM Studio']);
  });

  it('puts an agent that is installed and not signed in first, with its sign in', async () => {
    useAppStore.setState({
      providers: [
        {
          id: 'gemini',
          binary: 'agy',
          capabilities: { models: [] },
          connection: 'installed_disconnected',
          version: '1.9.0',
          identity: null,
          label: 'Gemini',
          error: null,
          docsUrl: 'https://docs.harborline.test',
        },
      ],
    });
    render(<AddProviderGrid setup={['gemini']} />);

    const found = screen.getByRole('group', { name: 'Found on this Mac' });
    within(found).getByText('Installed, not signed in');
    await userEvent.click(within(found).getByRole('button', { name: 'Sign in to Gemini' }));
    expect(useAppStore.getState().appStudio).toMatchObject({
      kind: 'connections',
      focus: { provider: 'gemini', action: 'login' },
    });
  });

  it('starts with every model off, turns five on at once and saves them on', async () => {
    renderSection();
    const ids = ['harbor-large', 'harbor-coder', 'relay-9b', 'relay-14b', 'notify-small'];
    stubStoryInvoke({
      custom_provider_probe: listOf({ ids }),
      secret_set: null,
    });
    await add({ kind: 'Models with a key', name: 'Groq' });
    await userEvent.type(screen.getByLabelText('API key'), 'acme-test-key');
    await userEvent.click(screen.getByRole('button', { name: 'Check connection' }));

    await screen.findByRole('button', { name: 'Add 0 models' });
    await userEvent.click(screen.getByRole('button', { name: 'Turn on all' }));
    expect(screen.getByRole('button', { name: 'Turn on all' })).toHaveProperty('disabled', true);
    await userEvent.click(screen.getByRole('button', { name: 'Add 5 models' }));

    await waitFor(() => expect(useAppStore.getState().customProviders).toHaveLength(1));
    const saved = useAppStore.getState().customProviders[0]?.models ?? [];
    expect(saved.filter((model) => model.isEnabled).map((model) => model.id)).toEqual(ids);
  });

  it('turns a tile into the setup with Check connection, and sets Junie up as an ACP agent', async () => {
    renderSection();
    await add({ kind: 'Coding agents', name: 'Junie' });

    expect(screen.queryByRole('button', { name: 'Add Junie' })).toBeNull();
    expect(screen.getByDisplayValue('junie')).toBe(
      screen.getByRole('textbox', { name: 'Command' }),
    );
    expect(screen.getByDisplayValue('--acp true')).toBe(
      screen.getByRole('textbox', { name: 'Arguments' }),
    );
    answer = { kind: 'notFound' };
    await userEvent.click(screen.getByRole('button', { name: 'Check connection' }));
    await screen.findByText(
      "Junie isn't installed on this Mac. Install it with curl -fsSL https://junie.jetbrains.com/install.sh | bash, then try again. Nothing was saved.",
    );
    expect(await listAcpAgents({ db: storySqlite() })).toEqual([]);
  });

  it('checks a Model API from its tile with its published address, then lists it as a custom provider', async () => {
    renderSection();
    await add({ kind: 'Models with a key', name: 'Groq' });
    expect(screen.getByDisplayValue('https://api.groq.com/openai/v1')).toBe(
      screen.getByRole('textbox', { name: 'Base URL' }),
    );
    await userEvent.type(screen.getByLabelText('API key'), 'acme-test-key');
    await userEvent.click(screen.getByRole('button', { name: 'Check connection' }));
    await screen.findByText('Connected. 1 models found.');
    expect(customProbed).toEqual([
      { baseUrl: 'https://api.groq.com/openai/v1', apiKey: 'acme-test-key' },
    ]);
    expect(screen.getByRole('button', { name: 'Add 0 models' })).toHaveProperty('disabled', true);
    expect(screen.queryByRole('button', { name: 'Turn on all' })).toBeNull();
    await userEvent.click(screen.getByRole('checkbox', { name: 'Use harbor-large' }));
    await userEvent.click(screen.getByRole('button', { name: 'Add 1 models' }));
    await waitFor(() => expect(useAppStore.getState().customProviders).toHaveLength(1));
    expect(screen.queryByRole('button', { name: 'Add Groq' })).toBeNull();
  });

  it('checks a public catalog by its key address, lets the user search it and saves the ticked models', async () => {
    const ids = Array.from({ length: 25 }, (_, index) => `harbor/model-${index + 1}`);
    stubStoryInvoke({
      custom_provider_probe: (args: Record<string, unknown>) => {
        customProbed.push(args);
        return listOf({ ids });
      },
      secret_set: null,
    });
    renderSection();
    await add({ kind: 'Models with a key', name: 'TrustedRouter' });
    await userEvent.type(screen.getByLabelText('API key'), 'acme-test-key');
    await userEvent.click(screen.getByRole('button', { name: 'Check connection' }));
    await screen.findByText('Connected. 25 models found.');
    expect(customProbed).toEqual([
      {
        baseUrl: 'https://api.trustedrouter.com/v1',
        apiKey: 'acme-test-key',
        keyPath: '/key',
        modelsPath: '/models?output_modalities=text&view=compact',
      },
    ]);
    expect(screen.getByRole('button', { name: 'Add 0 models' })).toHaveProperty('disabled', true);

    const search = screen.getByRole('searchbox', { name: 'Search models' });
    await userEvent.type(search, 'harborline');
    screen.getByText('No models match your search.');
    await userEvent.clear(search);
    await userEvent.type(search, 'MODEL-17');
    expect(screen.getAllByRole('checkbox')).toHaveLength(1);
    await userEvent.click(screen.getByRole('checkbox', { name: 'Use harbor/model-17' }));
    await userEvent.clear(search);
    expect(screen.getAllByRole('checkbox')).toHaveLength(25);

    await userEvent.click(screen.getByRole('button', { name: 'Add 1 models' }));
    await waitFor(() => expect(useAppStore.getState().customProviders).toHaveLength(1));
    expect(useAppStore.getState().customProviders[0]?.models.map((model) => model.id)).toEqual([
      'harbor/model-17',
    ]);
  });

  it('gives five models picked from a long list five rows in the picker', async () => {
    const ids = Array.from({ length: 776 }, (_, index) => `harbor/model-${index + 1}`);
    stubStoryInvoke({
      custom_provider_probe: listOf({ ids }),
      secret_set: null,
    });
    renderSection();
    await add({ kind: 'Models with a key', name: 'TrustedRouter' });
    await userEvent.type(screen.getByLabelText('API key'), 'acme-test-key');
    await userEvent.click(screen.getByRole('button', { name: 'Check connection' }));
    await screen.findByText('Connected. 776 models found.');
    expect(screen.queryByRole('button', { name: 'Turn on all' })).toBeNull();
    expect(screen.getAllByRole('checkbox').length).toBeLessThan(60);

    const picked = [7, 77, 177, 577, 776].map((index) => `harbor/model-${index}`);
    const search = screen.getByRole('searchbox', { name: 'Search models' });
    for (const id of picked) {
      await userEvent.clear(search);
      await userEvent.type(search, id);
      await userEvent.click(screen.getByRole('checkbox', { name: `Use ${id}` }));
    }
    await userEvent.click(screen.getByRole('button', { name: 'Add 5 models' }));
    await waitFor(() => expect(useAppStore.getState().customProviders).toHaveLength(1));
    cleanup();

    const saved = useAppStore.getState().customProviders[0];
    render(
      <RoutingPicker
        connectedProviders={['anthropic', 'custom']}
        provider="custom"
        model={`custom-${saved?.id ?? ''}/${picked[0] ?? ''}`}
        effort={{ editable: true, value: 'medium' }}
        disabled={false}
        ariaLabel="routing"
        onChange={vi.fn()}
      />,
    );
    await userEvent.click(screen.getByRole('button', { name: /routing/i }));
    expect(
      within(screen.getByRole('group', { name: 'Model' }))
        .getAllByRole('button')
        .map((button) => button.getAttribute('aria-label')),
    ).toEqual(picked);
  });

  it('saves only the models that are on, and an off one with half a price never stops it', async () => {
    renderSection();
    stubStoryInvoke({
      custom_provider_probe: listOf({ ids: ['harbor-large', 'relay-9b'] }),
      secret_set: null,
    });
    await add({ kind: 'Models with a key', name: 'Groq' });
    await userEvent.type(screen.getByLabelText('API key'), 'acme-test-key');
    await userEvent.click(screen.getByRole('button', { name: 'Check connection' }));
    await userEvent.click(await screen.findByRole('checkbox', { name: 'Use harbor-large' }));
    await userEvent.type(screen.getByLabelText('Input price of relay-9b'), '2');
    await userEvent.click(screen.getByRole('button', { name: 'Add 1 models' }));

    await waitFor(() => expect(useAppStore.getState().customProviders).toHaveLength(1));
    expect(useAppStore.getState().customProviders[0]?.models.map((model) => model.id)).toEqual([
      'harbor-large',
    ]);
  });

  it('names only the host and the status when the service is down during the key check', async () => {
    stubStoryInvoke({
      custom_provider_probe: { kind: 'refused', host: 'api.trustedrouter.com', status: 503 },
    });
    renderSection();
    await add({ kind: 'Models with a key', name: 'TrustedRouter' });
    await userEvent.type(screen.getByLabelText('API key'), 'acme-test-key');
    await userEvent.click(screen.getByRole('button', { name: 'Check connection' }));
    await screen.findByText('api.trustedrouter.com answered 503. Nothing was saved.');
    screen.getByRole('button', { name: 'Retry' });
  });

  it('checks the key of a public catalog typed by hand under Custom API', async () => {
    renderSection();
    await add({ kind: 'Something else', name: 'Custom API' });
    await userEvent.type(screen.getByRole('textbox', { name: 'Name' }), 'Harborline gateway');
    await userEvent.type(
      screen.getByRole('textbox', { name: 'Base URL' }),
      'https://api.trustedrouter.com/v1/',
    );
    await userEvent.type(screen.getByLabelText('API key'), 'acme-test-key');
    await userEvent.click(screen.getByRole('button', { name: 'Check connection' }));
    await screen.findByText('Connected. 1 models found.');
    expect(customProbed).toEqual([
      {
        baseUrl: 'https://api.trustedrouter.com/v1/',
        apiKey: 'acme-test-key',
        keyPath: '/key',
        modelsPath: '/models?output_modalities=text&view=compact',
      },
    ]);
  });

  it('asks for the plain model list once the address of a public catalog is changed', async () => {
    renderSection();
    await add({ kind: 'Models with a key', name: 'TrustedRouter' });
    const address = screen.getByRole('textbox', { name: 'Base URL' });
    await userEvent.clear(address);
    await userEvent.type(address, 'https://llm.harborline.dev/v1');
    await userEvent.type(screen.getByLabelText('API key'), 'acme-test-key');
    await userEvent.click(screen.getByRole('button', { name: 'Check connection' }));
    await screen.findByText('Connected. 1 models found.');
    expect(customProbed).toEqual([
      { baseUrl: 'https://llm.harborline.dev/v1', apiKey: 'acme-test-key' },
    ]);
    screen.getByRole('button', { name: 'Add 0 models' });
    expect(screen.queryByRole('searchbox', { name: 'Search models' })).toBeNull();
  });

  it('holds every field and model while it saves, and lets go when the save fails', async () => {
    renderSection();
    stubStoryInvoke({
      custom_provider_probe: listOf({ ids: ['harbor-large', 'relay-9b'] }),
      secret_set: null,
    });
    await add({ kind: 'Models with a key', name: 'Groq' });
    await userEvent.type(screen.getByLabelText('API key'), 'acme-test-key');
    await userEvent.click(screen.getByRole('button', { name: 'Check connection' }));
    await userEvent.click(await screen.findByRole('checkbox', { name: 'Use harbor-large' }));
    let refuse: (reason: Error) => void = () => undefined;
    const addCustomProvider = vi.fn(
      () =>
        new Promise<never>((_, reject) => {
          refuse = reject;
        }),
    );
    const original = useAppStore.getState().addCustomProvider;
    useAppStore.setState({ addCustomProvider });
    await userEvent.click(screen.getByRole('button', { name: 'Add 1 models' }));
    await waitFor(() => expect(addCustomProvider).toHaveBeenCalledOnce());

    await userEvent.click(screen.getByRole('button', { name: 'Turn on all' }));
    await userEvent.click(screen.getByRole('checkbox', { name: 'Use relay-9b' }));
    await userEvent.type(screen.getByLabelText('Name of harbor-large'), ' two');
    await userEvent.type(screen.getByLabelText('Input price of harbor-large'), '2');
    await userEvent.type(screen.getByRole('textbox', { name: 'Name' }), ' two');
    await userEvent.type(screen.getByRole('textbox', { name: 'Base URL' }), '/two');
    await userEvent.type(screen.getByLabelText('API key'), '-two');
    refuse(new Error('disk full'));
    useAppStore.setState({ addCustomProvider: original });

    await screen.findByText('disk full');
    screen.getByRole('button', { name: 'Add 1 models' });
    expect(screen.getByRole('checkbox', { name: 'Use relay-9b' })).toHaveProperty('checked', false);
    expect(screen.getByLabelText('Name of harbor-large')).toHaveProperty('value', 'harbor-large');
    expect(screen.getByLabelText('Input price of harbor-large')).toHaveProperty('value', '');
    expect(screen.getByRole('textbox', { name: 'Name' })).toHaveProperty('value', 'Groq');
    expect(screen.getByLabelText('API key')).toHaveProperty('value', 'acme-test-key');
    await userEvent.click(screen.getByRole('checkbox', { name: 'Use relay-9b' }));
    screen.getByRole('button', { name: 'Add 2 models' });
  });

  it('says the key was not checked when the list opens with any key, and still adds the model', async () => {
    renderSection();
    stubStoryInvoke({
      custom_provider_probe: listOf({ ids: ['harbor-large'], isKeyChecked: false }),
      secret_set: null,
    });
    await checkCustomApi();
    await screen.findByText('Key not checked. 1 models found.');
    screen.getByText('A wrong key fails on the first reply.');
    expect(screen.queryByText(/Connected/)).toBeNull();
    await userEvent.click(screen.getByRole('checkbox', { name: 'Use harbor-large' }));
    await userEvent.click(screen.getByRole('button', { name: 'Add 1 models' }));
    await waitFor(() => expect(useAppStore.getState().customProviders).toHaveLength(1));
  });

  it('never talks about a key on a local model that asked for none', async () => {
    renderSection();
    stubStoryInvoke({
      custom_provider_probe: listOf({ ids: ['harbor-large'], isKeyChecked: false }),
    });
    await add({ kind: 'Models on this Mac', name: 'Ollama' });
    await userEvent.click(screen.getByRole('button', { name: 'Check connection' }));
    await screen.findByText('Connected. 1 models found.');
  });

  it('says how many of the models are shown when the service has more', async () => {
    renderSection();
    const ids = Array.from({ length: 2000 }, (_, index) => `harbor/model-${index + 1}`);
    stubStoryInvoke({ custom_provider_probe: listOf({ ids, total: 10_400 }) });
    await checkCustomApi();
    await screen.findByText('Connected. 2,000 of 10,400 models shown.');
  });

  it('names the limit when the list is too large, and lets the user try again', async () => {
    renderSection();
    stubStoryInvoke({
      custom_provider_probe: { kind: 'tooLarge', host: 'llm.harborline.dev', limitMb: 8 },
    });
    await checkCustomApi();
    await screen.findByText(
      'llm.harborline.dev sent a model list larger than 8 MB. Nothing was saved.',
    );
    screen.getByRole('button', { name: 'Retry' });
  });

  it('shows a name without marks that turn the text, and keeps the id the service knows', async () => {
    renderSection();
    const turned = 'harbor-\u202eegral\u2066';
    stubStoryInvoke({
      custom_provider_probe: listOf({ ids: ['harbor-egral', turned] }),
      secret_set: null,
    });
    await checkCustomApi();
    await userEvent.click(await screen.findByRole('checkbox', { name: 'Use harbor-egral 2' }));
    expect(screen.getByLabelText('Name of harbor-egral 2')).toHaveProperty(
      'value',
      'harbor-egral 2',
    );
    await userEvent.click(screen.getByRole('button', { name: 'Add 1 models' }));
    await waitFor(() => expect(useAppStore.getState().customProviders).toHaveLength(1));
    expect(useAppStore.getState().customProviders[0]?.models).toMatchObject([
      { id: turned, label: 'harbor-egral 2' },
    ]);
  });

  it('gives a name to a model whose id holds only marks, and keeps that id', async () => {
    renderSection();
    stubStoryInvoke({
      custom_provider_probe: listOf({ ids: ['\u202e', '\u2066'] }),
      secret_set: null,
    });
    await checkCustomApi();
    await screen.findByRole('checkbox', { name: 'Use Unnamed model' });
    await userEvent.click(screen.getByRole('checkbox', { name: 'Use Unnamed model 2' }));
    await userEvent.click(screen.getByRole('button', { name: 'Add 1 models' }));
    await waitFor(() => expect(useAppStore.getState().customProviders).toHaveLength(1));
    expect(useAppStore.getState().customProviders[0]?.models).toMatchObject([
      { id: '\u2066', label: 'Unnamed model 2' },
    ]);
  });

  it('asks for no key on a local model and keeps the old state when the check fails', async () => {
    renderSection();
    await add({ kind: 'Models on this Mac', name: 'Ollama' });
    expect(screen.queryByLabelText('API key')).toBeNull();
    expect(screen.getByDisplayValue('http://localhost:11434/v1')).toBe(
      screen.getByRole('textbox', { name: 'Base URL' }),
    );
    stubStoryInvoke({ custom_provider_probe: { kind: 'unreachable', host: 'localhost:11434' } });
    await userEvent.click(screen.getByRole('button', { name: 'Check connection' }));
    await screen.findByText("localhost:11434 didn't answer. Nothing was saved.");
    expect(useAppStore.getState().customProviders).toEqual([]);
  });
});
