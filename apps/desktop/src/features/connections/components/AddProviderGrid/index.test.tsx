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
import type { AcpProbeResult } from '../AcpAgents/probeAcpAgent';

let useAppStore: StoryStore;
let answer: AcpProbeResult = { kind: 'ok', agentName: null };
const probed: Array<unknown> = [];
const customProbed: Array<unknown> = [];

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
      return { kind: 'ok', host: 'api.groq.com', models: [{ id: 'harbor-large' }] };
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

const renderSection = async () => {
  const { AddProviderGrid } = await import('./index');
  const { AcpAgents } = await import('../AcpAgents');
  render(
    <>
      <AcpAgents />
      <AddProviderGrid setup={[]} />
    </>,
  );
};

const fill = async () => {
  await userEvent.click(screen.getByRole('button', { name: 'Add Custom agent' }));
  await userEvent.type(screen.getByRole('textbox', { name: 'Name' }), 'Northwind agent');
  await userEvent.type(screen.getByRole('textbox', { name: 'Command' }), 'notify-relay');
  await userEvent.type(screen.getByRole('textbox', { name: 'Arguments' }), '--stdio');
};

describe('Add a provider, agents', () => {
  it('says what it takes, then tests the agent and adds it with its initial as the mark', async () => {
    await renderSection();
    await fill();
    await userEvent.click(screen.getByRole('button', { name: 'Check connection' }));
    await userEvent.click(await screen.findByRole('button', { name: 'Add agent' }));

    await waitFor(() => expect(screen.queryByRole('form', { name: 'Add an agent' })).toBeNull());
    expect(probed).toEqual([{ command: 'notify-relay', args: ['--stdio'] }]);
    screen.getByText('Northwind agent');
    screen.getByText('notify-relay --stdio');
    within(screen.getByRole('region', { name: 'Custom agents' })).getByText('N');
    expect(await listAcpAgents({ db: storySqlite() })).toHaveLength(1);
  });

  it('refuses an agent that never asks, saves nothing, and lets the user try again', async () => {
    answer = { kind: 'neverAsks' };
    await renderSection();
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
    await renderSection();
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
    await renderSection();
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
    await renderSection();
    await userEvent.click(screen.getByRole('button', { name: 'Add Grok Build' }));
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
    within(screen.getByRole('region', { name: 'Custom agents' })).getByText('G');
    expect(await listAcpAgents({ db: storySqlite() })).toHaveLength(1);
  });

  it('offers Droid in its protocol mode, names the install and the login step, then adds it once', async () => {
    await renderSection();
    await userEvent.click(screen.getByRole('button', { name: 'Add Droid' }));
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
    await renderSection();
    await userEvent.click(screen.getByRole('button', { name: 'Add Kimi Code' }));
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
    within(screen.getByRole('region', { name: 'Custom agents' })).getByText('K');
    expect(await listAcpAgents({ db: storySqlite() })).toHaveLength(1);
  });
});

describe('Add a provider, tiles', () => {
  it('groups the tiles by domain and has no switcher or one-per-row list', async () => {
    await renderSection();
    const section = screen.getByRole('region', { name: 'Add a provider' });
    const names = (label: string) =>
      within(within(section).getByRole('group', { name: label }))
        .getAllByRole('button')
        .map((button) => button.getAttribute('aria-label'));

    expect(names('Coding agents')).toEqual([
      'Add Grok Build',
      'Add Droid',
      'Add Kimi Code',
      'Add Qwen Code',
      'Add Kiro',
      'Add Mistral Vibe',
      'Add Junie',
      'Add Custom agent',
    ]);
    expect(names('Model APIs')).toEqual([
      'Add Groq',
      'Add DeepSeek',
      'Add xAI',
      'Add Together AI',
      'Add Fireworks',
      'Add Cerebras',
      'Add Z.ai GLM',
      'Add Mistral',
      'Add Custom API',
    ]);
    expect(names('Local models')).toEqual(['Add Ollama', 'Add LM Studio']);
    expect(within(section).queryByRole('group', { name: 'Cloud platforms' })).toBeNull();
    expect(within(section).queryByText('Later')).toBeNull();
    expect(screen.queryByRole('tab')).toBeNull();
    expect(screen.queryByRole('radio')).toBeNull();
    expect(screen.queryByText('This Mac')).toBeNull();
  });

  it('turns a tile into the setup with Check connection, and sets Junie up as an ACP agent', async () => {
    await renderSection();
    await userEvent.click(screen.getByRole('button', { name: 'Add Junie' }));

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
    await renderSection();
    await userEvent.click(screen.getByRole('button', { name: 'Add Groq' }));
    expect(screen.getByDisplayValue('https://api.groq.com/openai/v1')).toBe(
      screen.getByRole('textbox', { name: 'Base URL' }),
    );
    await userEvent.type(screen.getByLabelText('API key'), 'acme-test-key');
    await userEvent.click(screen.getByRole('button', { name: 'Check connection' }));
    await screen.findByText('Connected. 1 models found.');
    expect(customProbed).toEqual([
      { baseUrl: 'https://api.groq.com/openai/v1', apiKey: 'acme-test-key' },
    ]);
    await userEvent.click(screen.getByRole('button', { name: 'Add 1 models' }));
    await waitFor(() => expect(useAppStore.getState().customProviders).toHaveLength(1));
    expect(screen.queryByRole('button', { name: 'Add Groq' })).toBeNull();
  });

  it('asks for no key on a local model and keeps the old state when the check fails', async () => {
    await renderSection();
    await userEvent.click(screen.getByRole('button', { name: 'Add Ollama' }));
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
