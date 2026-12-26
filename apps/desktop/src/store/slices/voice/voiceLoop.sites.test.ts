vi.mock('@tauri-apps/api/core', async () =>
  (await import('../../storyHarness')).tauriCoreModuleMock(),
);
vi.mock('@tauri-apps/api/event', async () =>
  (await import('../../storyHarness')).tauriEventModuleMock(),
);
vi.mock('@goodboy/db', async () => (await import('../../storyHarness')).dbModuleMock());
vi.mock('../../../shared/lib/db', async () =>
  (await import('../../storyHarness')).dbLibModuleMock(),
);

import { beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
import { brandId } from '@goodboy/types';
import type { TerminalTabId } from '../../../shared/types/terminal';
import type { AnyVoiceCommand } from '../../../features/commands/voiceCommand';
import { workspaceBrowserScope } from '../browser/workspaceBrowserScope';
import { selectGridTool } from '../drawer/selectGridTool';
import {
  STORE_IMPORT_TIMEOUT_MS,
  browserTabHandlersOf,
  importStore,
  northwindFixture,
  resetStoryStore,
  scriptedVoiceModel,
  storySpies,
  stubStoryInvoke,
  voiceTestKit,
  type StoryStore,
} from '../../storyHarness';

type CallParams = {
  readonly tool: string;
  readonly args: { readonly [name: string]: unknown };
};

type RoundParams = {
  readonly calls: ReadonlyArray<CallParams>;
  readonly isFinal?: boolean;
};

type SaidParams = {
  readonly text: string;
  readonly language?: string;
};

const YOUTUBE = 'https://www.youtube.com/';
const FIGMA = 'https://www.figma.com/';

let store: StoryStore;
let commands: ReadonlyArray<AnyVoiceCommand>;
let kit: ReturnType<typeof voiceTestKit>;
let model: ReturnType<typeof scriptedVoiceModel>;
let host: ReturnType<typeof browserTabHandlersOf>;
let fx: ReturnType<typeof northwindFixture>;

const round = ({ calls, isFinal = false }: RoundParams): string =>
  JSON.stringify({ calls, ...(isFinal ? { final: true } : {}) });

const hear = ({ text, language = 'it' }: SaidParams) =>
  store.getState().submitUtterance({ text, language, source: 'voice', ports: kit.ports });

const plan = () => store.getState().voicePlan;

const scope = () => workspaceBrowserScope({ workspaceId: fx.workspace.id });

const urlsInFront = (): ReadonlyArray<string> => {
  const state = store.getState();
  const active = state.browserActiveTab[scope()] ?? null;
  return (state.browserSessionTabs[scope()] ?? [])
    .filter((tab) => tab.id === active)
    .map((tab) => tab.url);
};

const panelOf = (kind: string) => selectGridTool({ state: store.getState(), kind });

beforeAll(async () => {
  store = await importStore();
  commands = (await import('../../../features/commands/map/commandMap')).COMMAND_MAP;
}, STORE_IMPORT_TIMEOUT_MS);

beforeEach(async () => {
  await resetStoryStore();
  model = scriptedVoiceModel();
  host = browserTabHandlersOf();
  stubStoryInvoke({
    summarize_session: model.summarize,
    summarize_cancel: null,
    ...host.handlers,
  });
  fx = northwindFixture();
  store.setState({ ...fx.state, currentSessionId: null, appStudio: null });
  kit = voiceTestKit({ store, extra: commands });
});

describe('a site said by its name', () => {
  it('closes the terminal and then shows the site beside the Board', async () => {
    store.getState().openDrawer({
      kind: 'terminal',
      sessionId: null,
      payload: { terminalId: brandId<TerminalTabId>({ value: 'terminal-open' }) },
    });
    model.say({
      text: round({
        calls: [
          { tool: 'dock.close', args: { tool: 'terminal' } },
          { tool: 'browser.open', args: { url: YOUTUBE } },
        ],
        isFinal: true,
      }),
    });

    await hear({ text: 'Via il terminale, poi portami su YouTube' });

    expect(plan()?.steps.map((step) => step.status)).toEqual(['done', 'done']);
    expect(panelOf('terminal')).toBeNull();
    expect(panelOf('browser')).toMatchObject({ kind: 'browser', sessionId: null });
    expect(urlsInFront()).toEqual([YOUTUBE]);
    expect(storySpies.tauriInvoke.mock.calls.map(([name]) => name)).not.toContain('open_url');
  });

  it.each([
    ['Mostrami YouTube nel browser', 'it', YOUTUBE],
    ['Collegati al mio account di Figma', 'it', FIGMA],
    ['Vai su Figma e fammi fare il login', 'it', FIGMA],
    ['sign me in to Figma', 'en', FIGMA],
    ['open YouTube in the browser', 'en', YOUTUBE],
  ])('opens "%s" at once and asks no model', async (text, language, url) => {
    await hear({ text, language });

    expect(model.prompts).toEqual([]);
    expect(plan()?.steps.map((step) => step.status)).toEqual(['done']);
    expect(urlsInFront()).toEqual([url]);
  });

  it('opens the site when the model only shows an empty browser', async () => {
    model.say({
      text: round({ calls: [{ tool: 'dock.open', args: { tool: 'browser' } }], isFinal: true }),
    });

    await hear({ text: 'Non riesci a portarmi su YouTube?' });

    expect(plan()?.steps.map((step) => step.commandId)).toEqual(['browser.open']);
    expect(urlsInFront()).toEqual([YOUTUBE]);
  });

  it('opens the site when the model says it cannot', async () => {
    model.say({
      text: round({ calls: [{ tool: 'say', args: { text: 'Non posso aprire Figma.' } }] }),
    });

    await hear({ text: 'Chiudi tutto e apri Figma' });

    expect(plan()?.steps.map((step) => step.status)).toEqual(['done']);
    expect(urlsInFront()).toEqual([FIGMA]);
  });

  it('searches inside the site, never inside the app', async () => {
    model.say({
      text: round({
        calls: [{ tool: 'browser.open', args: { url: 'YouTube', search: 'webhook retries' } }],
        isFinal: true,
      }),
    });

    await hear({ text: 'search YouTube for webhook retries', language: 'en' });

    expect(plan()?.steps.map((step) => step.commandId)).toEqual(['browser.open']);
    expect(plan()?.steps.map((step) => step.status)).toEqual(['done']);
    expect(urlsInFront()).toEqual([
      'https://www.youtube.com/results?search_query=webhook%20retries',
    ]);
  });

  it('asks before it searches for words nobody said, and says which site it cannot search', async () => {
    model.say({
      text: round({
        calls: [{ tool: 'browser.open', args: { url: 'YouTube', search: 'northwind payouts' } }],
        isFinal: true,
      }),
    });
    await hear({ text: 'search YouTube for webhook retries', language: 'en' });
    expect(plan()?.steps[0]?.pending?.kind).toBe('confirm');

    model.say({
      text: round({
        calls: [{ tool: 'browser.open', args: { url: 'Figma', search: 'webhook retries' } }],
        isFinal: true,
      }),
    });
    await hear({ text: 'search Figma for webhook retries', language: 'en' });
    expect(plan()?.steps[0]?.reason).toContain('search inside "Figma"');
  });

  it('asks before an address the model made up from a name', async () => {
    model.say({
      text: round({
        calls: [{ tool: 'browser.open', args: { url: 'https://harborline.com' } }],
        isFinal: true,
      }),
    });

    await hear({ text: 'Vai sul sito di Harborline' });

    expect(plan()?.steps[0]?.pending).toMatchObject({
      kind: 'confirm',
      text: 'Open https://harborline.com/',
    });
    expect(host.opened).toEqual([]);
  });

  it('asks for the address of a name nobody knows and then opens what was spelled', async () => {
    model.say({
      text: round({
        calls: [{ tool: 'browser.open', args: { url: 'Harborline' } }],
        isFinal: true,
      }),
    });
    model.say({
      text: round({
        calls: [{ tool: 'browser.open', args: { url: 'harborline punto example' } }],
        isFinal: true,
      }),
    });

    await hear({ text: 'Vai sul sito di Harborline' });

    expect(plan()?.steps[0]).toMatchObject({
      status: 'failed',
      reason: 'I don\'t know the address of "Harborline". Say it, such as harborline.dev.',
    });

    await hear({ text: 'harborline punto example' });

    expect(urlsInFront()).toEqual(['https://harborline.example/']);
  });

  it('says it did not open when the page fails, and a retry opens it', async () => {
    stubStoryInvoke({
      ...host.handlers,
      browser_tab_open: () => {
        throw { kind: 'failed', message: 'no webview' };
      },
    });

    await hear({ text: 'Apri YouTube' });

    expect(plan()?.steps[0]).toMatchObject({
      status: 'failed',
      reason: "Couldn't open that address.",
    });
    stubStoryInvoke(host.handlers);

    await store.getState().retryStep({ planId: plan()?.id ?? '', stepIndex: 0 });

    expect(plan()?.steps[0]?.status).toBe('done');
    expect(urlsInFront()).toEqual([YOUTUBE]);
  });

  it('searches the site on screen without its name and without a question', async () => {
    await hear({ text: 'open YouTube in the browser', language: 'en' });
    model.say({
      text: round({
        calls: [{ tool: 'browser.open', args: { url: 'YouTube', search: 'webhook retries' } }],
        isFinal: true,
      }),
    });

    await hear({ text: 'look for webhook retries', language: 'en' });

    expect(plan()?.steps.map((step) => step.status)).toEqual(['done']);
    expect(urlsInFront()[0]).toContain('webhook');
  });

  it('offers the model the link command and names the site while a page is shown', async () => {
    await hear({ text: 'open YouTube in the browser', language: 'en' });
    model.say({ text: round({ calls: [{ tool: 'say', args: { text: 'Ok.' } }] }) });

    await hear({ text: 'open the second result', language: 'en' });

    const prompt = JSON.stringify(model.prompts.at(-1));
    expect(prompt).toContain('browser.openLink');
    expect(prompt).toContain('Browser panel shows a page of www.youtube.com');
  });
});
