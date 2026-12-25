import { expect, vi } from 'vitest';
import { act, fireEvent, screen, waitFor } from '@testing-library/react';
import { invoke } from '@tauri-apps/api/core';
import { shortcutGlyphs, type ShortcutId } from '../../../shared/keyboard/registry';
import { ASSISTANT_NAME } from '../../../features/voice/ASSISTANT_NAME';
import { openAssistantChat } from '../../../features/voice/openAssistantChat';
import { resolveArgsDouble, voiceTestKit } from '../../../store/storyHarness';
import { pressShortcut } from '../../helpers/pressKey';
import { WAIT, settle, useAppStore, type Ctx, type Row } from './harness';

const CHOICES = ['Retry the webhook', 'Fix the rounding drift', 'Rotate the notify-relay key'];

type PlanParams = {
  readonly isChoice: boolean;
  readonly ctx: Ctx;
};

type Kit = ReturnType<typeof voiceTestKit>;

const planWaiting = async ({ isChoice, ctx }: PlanParams): Promise<Kit> => {
  const kit = voiceTestKit({ store: useAppStore });
  const choicePorts = {
    resolveArgs: resolveArgsDouble({
      names: {},
      ambiguous: {
        webhook: {
          question: 'Which session?',
          candidates: CHOICES.map((label) => ({ label, detail: 'payments-api', value: label })),
        },
      },
    }),
    understand: async () => [
      { commandId: 'test.mark', args: { sessionId: { spoken: 'webhook' } } },
    ],
  };
  const sendPorts = {
    understand: async () => [{ commandId: 'test.send', args: { sessionId: ctx.sessionId } }],
  };
  const ports = { ...kit.ports, ...(isChoice ? choicePorts : sendPorts) };
  act(() => useAppStore.getState().voiceListen({ captureId: 'voice-capture-1' }));
  act(() => useAppStore.getState().setVoiceMic({ mic: 'ready' }));
  act(() => openAssistantChat({ isWide: false }));
  await act(async () => {
    await useAppStore.getState().submitUtterance({
      text: 'send it to the webhook one',
      language: 'en',
      source: 'voice',
      ports,
    });
  });
  await screen.findByRole('heading', { name: ASSISTANT_NAME }, WAIT);
  return kit;
};

type KeyRowParams = {
  readonly id: ShortcutId;
  readonly open: (ctx: Ctx) => Promise<void>;
  readonly lands: (ctx: Ctx) => Promise<void>;
};

const voiceRow = ({ id, open, lands }: KeyRowParams): Row => ({
  name: `key ${id} (${shortcutGlyphs(id)}) in the Goodboy chat`,
  covers: [`key:${id}`],
  open,
  lands,
});

type PickParams = {
  readonly id: ShortcutId;
  readonly choice: number;
};

const pickRow = ({ id, choice }: PickParams): Row => {
  const held: { kit: Kit | null } = { kit: null };
  return voiceRow({
    id,
    open: async (ctx) => {
      held.kit = await planWaiting({ isChoice: true, ctx });
      pressShortcut({ id, target: document.body });
      await settle();
    },
    lands: () => waitFor(() => expect(held.kit?.log).toEqual([`mark:${CHOICES[choice]}`]), WAIT),
  });
};

const captureStarts = (): number =>
  vi.mocked(invoke).mock.calls.filter((call) => call[0] === 'voice_capture_start').length;

export const VOICE_KEY_ROWS: ReadonlyArray<Row> = [
  voiceRow({
    id: 'voice.talk',
    open: async () => {
      pressShortcut({ id: 'voice.talk', target: window });
      await settle();
    },
    lands: async () => {
      await waitFor(() => expect(captureStarts()).toBe(1), WAIT);
      fireEvent.keyUp(window, { code: 'Space', ctrlKey: true });
      await settle();
    },
  }),
  voiceRow({
    id: 'voice.confirmStep',
    open: async (ctx) => {
      await planWaiting({ isChoice: false, ctx });
      pressShortcut({ id: 'voice.confirmStep', target: document.body });
      await settle();
    },
    lands: () => waitFor(() => expect(useAppStore.getState().voicePlan?.status).toBe('done'), WAIT),
  }),
  pickRow({ id: 'voice.pickFirst', choice: 0 }),
  pickRow({ id: 'voice.pickSecond', choice: 1 }),
  pickRow({ id: 'voice.pickThird', choice: 2 }),
];
