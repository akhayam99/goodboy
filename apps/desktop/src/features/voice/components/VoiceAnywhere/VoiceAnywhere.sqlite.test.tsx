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
vi.mock('../../../../shared/platform', () => ({ currentPlatform: () => 'darwin' }));

import { afterEach, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
import { act, cleanup, fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import { aSession } from '@goodboy/types/testing';
import {
  importStore,
  openStorySqlite,
  resetStoryStore,
  storySpies,
  stubStoryInvoke,
  voiceTestKit,
  STORE_IMPORT_TIMEOUT_MS,
  type StoryStore,
} from '../../../../store/storyHarness';
import { resolveArgsDouble } from '../../../../test/storyHarness/resolveArgsDouble';
import { CommandCenter } from '../../../../app/components/AppTopBar/CommandCenter';
import { shortcutGlyphs } from '../../../../shared/keyboard/registry';
import { NAMES } from '../../../../shared/utils/names';
import { COMMAND_MAP } from '../../../commands/map/commandMap';
import type { PlanInputStep } from '../../../commands/plan';
import type { VoicePorts } from '../../../commands/voicePorts';
import { registerEscapeLayer } from '@goodboy/ui';
import { ASSISTANT_NAME } from '../../ASSISTANT_NAME';
import { FLOAT_DISMISS_MS } from '../../floatDismissMs';
import { resolveSpokenArgs } from '../../../commands/resolve/resolveSpokenArgs';
import { seedUnderstand } from '../../seedUnderstand';
import { VoiceControlBridge } from '../VoiceControlBridge';
import { loadVoiceEngine } from '../../loadVoiceEngine';

const OPEN_CHAT = 'Open chat';

const A = aSession({ goal: 'Fix the rounding drift in the settlement export' });
const B = aSession({ goal: 'Retry the webhook in payments-api' });

let store: StoryStore;
let themeOf: () => string;
let resetTheme: () => void;

beforeAll(async () => {
  store = await importStore();
  await loadVoiceEngine();
  const theme = await import('../../../../shared/lib/theme');
  themeOf = () => theme.useThemeStore.getState().preference;
  resetTheme = () => theme.switchTheme({ to: 'dark' });
}, STORE_IMPORT_TIMEOUT_MS);

beforeEach(async () => {
  await resetStoryStore();
  await openStorySqlite();
  resetTheme();
  stubStoryInvoke({
    voice_capture_start: () => ({ captureId: 'voice-capture-1' }),
    voice_engine_warm: () => undefined,
    voice_capture_stop: () => null,
    voice_capture_cancel: () => null,
  });
  store.setState({ sessions: [A, B], currentSessionId: A.id });
});

afterEach(() => {
  vi.useRealTimers();
  cleanup();
});

type CallParams = {
  readonly command: string;
};

type SpeakParams = {
  readonly text: string;
  readonly ports: VoicePorts;
};

type StepsParams = {
  readonly steps: ReadonlyArray<PlanInputStep>;
};

const callsTo = ({ command }: CallParams) =>
  storySpies.tauriInvoke.mock.calls.filter((call) => call[0] === command);

const press = (): void => {
  act(() => {
    window.dispatchEvent(
      new KeyboardEvent('keydown', { code: 'Space', altKey: true, cancelable: true }),
    );
  });
};

const release = (): void => {
  act(() => {
    window.dispatchEvent(new KeyboardEvent('keyup', { code: 'Space', altKey: true }));
  });
};

const kitPorts = ({ steps }: StepsParams): VoicePorts => {
  const kit = voiceTestKit({ store });
  return { ...kit.ports, understand: async () => steps };
};

const realPorts = (): VoicePorts => ({
  ...voiceTestKit({ store }).ports,
  commands: COMMAND_MAP,
  understand: seedUnderstand,
  resolveArgs: resolveSpokenArgs,
});

const speak = async ({ text, ports }: SpeakParams): Promise<void> => {
  const before = callsTo({ command: 'voice_capture_start' }).length;
  press();
  await waitFor(() => expect(callsTo({ command: 'voice_capture_start' })).toHaveLength(before + 1));
  release();
  act(() => store.getState().setVoiceMic({ mic: 'ready' }));
  await act(async () => {
    await store.getState().submitUtterance({ text, language: 'en', source: 'voice', ports });
  });
};

const card = () => screen.getByRole('region', { name: ASSISTANT_NAME });

const renderBar = () =>
  render(
    <>
      <VoiceControlBridge />
      <button type="button">Outside</button>
      <textarea aria-label="Composer" />
      <div role="tab" tabIndex={0} aria-selected={false}>
        Activity
      </div>
      <CommandCenter />
    </>,
  );

const announced = () => document.querySelector('[data-voice-announce]')?.textContent ?? '';

type KeyParams = {
  readonly target: EventTarget;
  readonly key: string;
};

const keyOn = ({ target, key }: KeyParams): void => {
  act(() => {
    target.dispatchEvent(new KeyboardEvent('keydown', { key, bubbles: true, cancelable: true }));
  });
};

const searchName = () => `${NAMES.searchOrRun} (${shortcutGlyphs('palette.open')})`;

describe('voice from any page', () => {
  it('leaves the speech engine alone at launch and warms it when the key goes down', async () => {
    renderBar();
    await act(async () => {});
    expect(callsTo({ command: 'voice_engine_warm' })).toHaveLength(0);

    press();

    await waitFor(() => expect(callsTo({ command: 'voice_engine_warm' })).toHaveLength(1));
  });

  it('turns Search or run into the listening pill while held, stays on the page, and reads Working on release', async () => {
    renderBar();
    press();
    await waitFor(() => expect(callsTo({ command: 'voice_capture_start' })).toHaveLength(1));

    const pill = screen.getByLabelText(`Listening, release ${shortcutGlyphs('voice.talk')} to run`);
    expect(pill.getAttribute('role')).toBeNull();
    expect(announced()).toBe('Listening');
    expect(screen.queryByRole('button', { name: searchName() })).toBeNull();
    act(() =>
      store.getState().voiceHearPartial({
        captureId: 'voice-capture-1',
        committed: 'allow Lead to run',
        pendingWords: 2,
        language: 'en',
      }),
    );
    await waitFor(() => expect(pill.textContent).toContain('allow Lead to run'));
    expect(pill.textContent).not.toContain('the tests');

    release();
    await waitFor(() => expect(callsTo({ command: 'voice_capture_stop' })).toHaveLength(1));
    act(() => store.getState().setVoiceMic({ mic: 'working' }));
    screen.getByLabelText('Working');
    expect(announced()).toBe('Working');
    expect(store.getState().appStudio).toBeNull();
    expect(store.getState().currentSessionId).toBe(A.id);
  });

  it('shows the confirm in a card under the pill and runs the step on Enter at window level', async () => {
    const ports = kitPorts({ steps: [{ commandId: 'test.send', args: { sessionId: B.id } }] });
    renderBar();
    await speak({ text: 'send it to the webhook one', ports });

    const surface = card();
    expect(document.querySelector('[role="dialog"]')).toBeNull();
    expect(surface.querySelector('[data-voice-card="peek-block"]')).not.toBeNull();
    expect(surface.textContent).not.toContain(NAMES.whatIUnderstood);
    screen.getByRole('button', { name: 'Send' });
    screen.getByRole('button', { name: searchName() });

    act(() => screen.getByRole('button', { name: 'Outside' }).focus());
    act(() => {
      window.dispatchEvent(
        new KeyboardEvent('keydown', { key: 'Enter', code: 'Enter', cancelable: true }),
      );
    });

    await waitFor(() => expect(store.getState().voicePlan?.status).toBe('done'));
    const line = await within(card()).findByText('“send it to the webhook one”');
    expect(line.closest('[data-voice-card]')?.getAttribute('data-voice-card')).toBe('line');
    expect(card().textContent).not.toContain('test.send');
    screen.getByRole('button', { name: OPEN_CHAT });
  });

  it('cancels from the card with Esc: nothing runs and the card closes', async () => {
    const kit = voiceTestKit({ store });
    const ports: VoicePorts = {
      ...kit.ports,
      understand: async () => [{ commandId: 'test.send', args: { sessionId: B.id } }],
    };
    renderBar();
    await speak({ text: 'send it', ports });
    card();

    act(() => {
      window.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', cancelable: true }));
    });

    await waitFor(() => expect(store.getState().voicePlan?.status).toBe('cancelled'));
    expect(kit.log).toEqual([]);
    expect(screen.queryByRole('region', { name: ASSISTANT_NAME })).toBeNull();
  });

  it('cancels from the Cancel button and gives focus back to where you were', async () => {
    const kit = voiceTestKit({ store });
    const ports: VoicePorts = {
      ...kit.ports,
      understand: async () => [{ commandId: 'test.send', args: { sessionId: B.id } }],
    };
    renderBar();
    const outside = screen.getByRole('button', { name: 'Outside' });
    act(() => outside.focus());
    await speak({ text: 'send it', ports });
    expect(document.activeElement).toBe(outside);
    const cancel = screen.getByRole('button', { name: NAMES.cancelVoiceSteps });
    act(() => cancel.focus());

    fireEvent.click(cancel);

    await waitFor(() => expect(screen.queryByRole('region', { name: ASSISTANT_NAME })).toBeNull());
    expect(document.activeElement).toBe(outside);
    expect(kit.log).toEqual([]);
  });

  it('picks a candidate with the number key from the card', async () => {
    const kit = voiceTestKit({ store });
    const ports: VoicePorts = {
      ...kit.ports,
      resolveArgs: resolveArgsDouble({
        names: {},
        ambiguous: {
          webhook: {
            question: 'Which session?',
            candidates: [
              { label: 'Retry the webhook', detail: 'payments-api', value: B.id },
              { label: 'Fix the rounding drift', detail: 'ledger-core', value: A.id },
            ],
          },
        },
      }),
      understand: async () => [
        { commandId: 'test.mark', args: { sessionId: { spoken: 'webhook' } } },
      ],
    };
    renderBar();
    await speak({ text: 'mark that one', ports });
    screen.getByText('Which session?');
    act(() => screen.getByRole('button', { name: 'Outside' }).focus());

    act(() => {
      window.dispatchEvent(
        new KeyboardEvent('keydown', { key: '2', code: 'Digit2', cancelable: true }),
      );
    });

    await waitFor(() => expect(kit.log).toEqual([`mark:${A.id}`]));
  });

  it('keeps the card when a step navigates to another page', async () => {
    const kit = voiceTestKit({ store });
    const ports: VoicePorts = {
      ...kit.ports,
      understand: async () => [
        { commandId: 'test.navigate', args: { sessionId: B.id } },
        { commandId: 'test.send', args: { sessionId: B.id } },
      ],
    };
    renderBar();
    await speak({ text: 'open the webhook one and send it', ports });

    await waitFor(() => expect(store.getState().currentSessionId).toBe(B.id));
    card();
    screen.getByRole('button', { name: 'Send' });
  });

  it('undoes from the one line result, then dismisses itself after 12 seconds', async () => {
    vi.useFakeTimers({ shouldAdvanceTime: true });
    renderBar();
    await speak({ text: 'switch to light theme', ports: realPorts() });
    await waitFor(() => expect(themeOf()).toBe('light'));
    const line = card();
    expect(line.querySelector('[data-voice-card]')?.getAttribute('data-voice-card')).toBe('line');

    fireEvent.click(screen.getByRole('button', { name: NAMES.undoVoiceCommand }));

    await waitFor(() => expect(themeOf()).toBe('dark'));
    await waitFor(() =>
      expect(document.querySelector('[data-voice-tone]')?.getAttribute('data-voice-tone')).toBe(
        'undone',
      ),
    );
    expect(screen.queryByRole('button', { name: NAMES.undoVoiceCommand })).toBeNull();

    act(() => {
      vi.advanceTimersByTime(FLOAT_DISMISS_MS.undone);
    });
    expect(store.getState().voicePeekId).toBeNull();
    expect(screen.queryByRole('region', { name: ASSISTANT_NAME })).toBeNull();
  });

  it('dismisses the result with Esc and opens the chat from it', async () => {
    renderBar();
    await speak({ text: 'switch to light theme', ports: realPorts() });
    card();

    act(() => {
      window.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', cancelable: true }));
    });
    expect(screen.queryByRole('region', { name: ASSISTANT_NAME })).toBeNull();

    await speak({ text: 'switch to dark theme', ports: realPorts() });
    fireEvent.click(screen.getByRole('button', { name: OPEN_CHAT }));
    expect(store.getState().drawer?.kind).toBe('assistant');
    expect(store.getState().voicePeekId).toBeNull();
  });

  it('shows a failed step as one line with its reason and retries it', async () => {
    const kit = voiceTestKit({ store });
    kit.failNext({ times: 1 });
    const ports: VoicePorts = {
      ...kit.ports,
      understand: async () => [{ commandId: 'test.flaky', args: { sessionId: B.id } }],
    };
    renderBar();
    await speak({ text: 'flake it', ports });

    await within(card()).findByText('The host said no.');
    expect(announced()).toContain('The host said no.');

    fireEvent.click(screen.getByRole('button', { name: NAMES.retryVoiceStep }));

    await waitFor(() => expect(store.getState().voicePlan?.status).toBe('done'));
    expect(kit.log).toEqual([`flaky:${B.id}`, `flaky:${B.id}`]);
  });

  it('shows no card on the Voice page: the pill stays and the page keeps the plan', async () => {
    store.setState({ appStudio: { kind: 'voice' } });
    renderBar();
    press();
    await waitFor(() => expect(callsTo({ command: 'voice_capture_start' })).toHaveLength(1));

    screen.getByRole('button', { name: searchName() });
    expect(store.getState().voicePeekId).toBeNull();
  });

  it('shows no card for a typed phrase from the Voice page after you leave it', async () => {
    renderBar();
    await act(async () => {
      await store.getState().submitUtterance({
        text: 'switch to light theme',
        language: null,
        source: 'typed',
        ports: realPorts(),
      });
    });
    expect(screen.queryByRole('region', { name: ASSISTANT_NAME })).toBeNull();
  });
});

describe('voice card stays out of your way', () => {
  const sendPorts = () => {
    const kit = voiceTestKit({ store });
    const ports: VoicePorts = {
      ...kit.ports,
      understand: async () => [{ commandId: 'test.send', args: { sessionId: B.id } }],
    };
    return { kit, ports };
  };

  it('keeps focus in the composer when the card appears, and Enter there confirms nothing', async () => {
    const { kit, ports } = sendPorts();
    renderBar();
    const composer = screen.getByRole('textbox', { name: 'Composer' });
    act(() => composer.focus());

    await speak({ text: 'send it', ports });
    card();

    expect(document.activeElement).toBe(composer);
    keyOn({ target: composer, key: 'Enter' });
    keyOn({ target: composer, key: '1' });
    await act(async () => undefined);
    expect(store.getState().voicePlan?.status).toBe('needs');
    expect(kit.log).toEqual([]);
  });

  it('gives focus back to the composer after Send is pressed from the card', async () => {
    const { kit, ports } = sendPorts();
    renderBar();
    const composer = screen.getByRole('textbox', { name: 'Composer' });
    act(() => composer.focus());
    await speak({ text: 'send it', ports });
    const send = screen.getByRole('button', { name: 'Send' });
    act(() => send.focus());

    fireEvent.click(send);

    await waitFor(() => expect(kit.log).toEqual([`send:${B.id}`]));
    await waitFor(() => expect(document.activeElement).toBe(composer));
  });

  it('leaves the plan waiting when Esc is pressed in a text field', async () => {
    const { kit, ports } = sendPorts();
    renderBar();
    const composer = screen.getByRole('textbox', { name: 'Composer' });
    act(() => composer.focus());
    await speak({ text: 'send it', ports });

    keyOn({ target: composer, key: 'Escape' });

    expect(store.getState().voicePlan?.status).toBe('needs');
    card();
    expect(kit.log).toEqual([]);
  });

  it('does not confirm with Enter on a focused tab of the page', async () => {
    const { kit, ports } = sendPorts();
    renderBar();
    const tab = screen.getByRole('tab', { name: 'Activity' });
    act(() => tab.focus());
    await speak({ text: 'send it', ports });

    keyOn({ target: tab, key: 'Enter' });

    await act(async () => undefined);
    expect(store.getState().voicePlan?.status).toBe('needs');
    expect(kit.log).toEqual([]);
  });

  it('lets an open popover take Esc before the result line', async () => {
    const closePopover = vi.fn();
    const unregister = registerEscapeLayer(closePopover);
    renderBar();
    await speak({ text: 'switch to light theme', ports: realPorts() });
    card();

    act(() => {
      window.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', cancelable: true }));
    });

    expect(closePopover).toHaveBeenCalledTimes(1);
    card();
    unregister();
  });

  it('says what happened in the past tense and announces it in the live region', async () => {
    renderBar();
    await speak({ text: 'switch to light theme', ports: realPorts() });

    await within(card()).findByText('Switched to the light theme');
    expect(announced()).toBe('Switched to the light theme');
  });

  it('announces a confirm that needs you', async () => {
    const { ports } = sendPorts();
    renderBar();
    await speak({ text: 'send it', ports });

    expect(announced()).toMatch(/^Needs you: .+\. Enter confirms, Esc cancels\.$/);
  });

  it('holds the line while hovered and closes it after you leave', async () => {
    vi.useFakeTimers({ shouldAdvanceTime: true });
    renderBar();
    await speak({ text: 'switch to light theme', ports: realPorts() });
    const line = card().querySelector<HTMLElement>('[data-voice-card="line"]');
    if (line === null) {
      throw new Error('the result line is missing');
    }

    act(() => {
      vi.advanceTimersByTime(11_000);
    });
    fireEvent.pointerEnter(line);
    act(() => {
      vi.advanceTimersByTime(20_000);
    });
    card();

    fireEvent.pointerLeave(line);
    act(() => {
      vi.advanceTimersByTime(FLOAT_DISMISS_MS.done);
    });
    expect(screen.queryByRole('region', { name: ASSISTANT_NAME })).toBeNull();
  });

  it('closes a failed line after 30 seconds', async () => {
    vi.useFakeTimers({ shouldAdvanceTime: true });
    const kit = voiceTestKit({ store });
    kit.failNext({ times: 1 });
    const ports: VoicePorts = {
      ...kit.ports,
      understand: async () => [{ commandId: 'test.flaky', args: { sessionId: B.id } }],
    };
    renderBar();
    await speak({ text: 'flake it', ports });
    await within(card()).findByText('The host said no.');

    act(() => {
      vi.advanceTimersByTime(FLOAT_DISMISS_MS.done);
    });
    card();
    act(() => {
      vi.advanceTimersByTime(FLOAT_DISMISS_MS.failed);
    });
    expect(screen.queryByRole('region', { name: ASSISTANT_NAME })).toBeNull();
  });

  it('brings the waiting card back when a new hold hears nothing', async () => {
    const { kit, ports } = sendPorts();
    renderBar();
    await speak({ text: 'send it', ports });
    card();

    press();
    await waitFor(() => expect(callsTo({ command: 'voice_capture_start' })).toHaveLength(2));
    expect(screen.queryByRole('region', { name: ASSISTANT_NAME })).toBeNull();
    release();
    act(() => {
      store.getState().setVoiceMic({ mic: 'ready' });
      store.getState().voiceHearFailed({ error: null });
    });

    card();
    screen.getByRole('button', { name: 'Send' });
    expect(store.getState().voicePlan?.status).toBe('needs');
    expect(kit.log).toEqual([]);
  });
});
