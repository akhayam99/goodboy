// @vitest-environment happy-dom

vi.mock('@tauri-apps/api/core', async () =>
  (await import('../../../../store/storyHarness')).tauriCoreModuleMock(),
);
vi.mock('@tauri-apps/api/event', async () =>
  (await import('../../../../store/storyHarness')).tauriEventModuleMock(),
);

import { act, cleanup, fireEvent, render, screen } from '@testing-library/react';
import { afterEach, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
import { OVERLAY_SELECTOR } from '../../../../shared/keyboard/overlaySelector';
import {
  STORE_IMPORT_TIMEOUT_MS,
  importStore,
  resetStoryStore,
  type StoryStore,
} from '../../../../store/storyHarness';
import { shortcutGlyphs } from '../../../../shared/keyboard/registry';
import type { CardView } from '../../cardViewOf';
import { VoiceCard } from '.';

let store: StoryStore;
const confirmStep = vi.fn(async () => undefined);
const cancelPlan = vi.fn(async () => undefined);
const pickCandidate = vi.fn(async () => undefined);
const pickTurnChoice = vi.fn(async () => true);
const undoHistoryEntry = vi.fn(async () => true);
const retryHistoryEntry = vi.fn(async () => undefined);
const onClose = vi.fn();
const onOpen = vi.fn();

beforeAll(async () => {
  store = await importStore();
}, STORE_IMPORT_TIMEOUT_MS);

beforeEach(async () => {
  await resetStoryStore();
  for (const spy of [
    confirmStep,
    cancelPlan,
    pickCandidate,
    pickTurnChoice,
    undoHistoryEntry,
    retryHistoryEntry,
    onClose,
    onOpen,
  ]) {
    spy.mockClear();
  }
  store.setState({
    confirmStep,
    cancelPlan,
    pickCandidate,
    pickTurnChoice,
    undoHistoryEntry,
    retryHistoryEntry,
  });
});

afterEach(() => {
  cleanup();
});

const show = (view: CardView) =>
  render(<VoiceCard view={view} onClose={onClose} onOpen={onOpen} />);

const card = (): HTMLElement => {
  const found = document.querySelector<HTMLElement>('[data-voice-card="float"]');
  if (found === null) {
    throw new Error('no card');
  }
  return found;
};

describe('the voice card', () => {
  it('draws nothing for none', () => {
    show({ kind: 'none' });

    expect(document.querySelector('[data-voice-card]')).toBeNull();
  });

  it('says Listening with the bars', () => {
    show({ kind: 'listening' });

    expect(card().textContent).toContain('Listening');
    expect(card().querySelector('[data-listen-bars]')).not.toBeNull();
  });

  it('is a small pill of its own width until words come', () => {
    const { rerender } = show({ kind: 'listening' });
    expect(card().dataset.voiceCardSize).toBe('pill');

    rerender(
      <VoiceCard
        view={{ kind: 'live', said: 'merge', pendingWords: '' }}
        onClose={onClose}
        onOpen={onOpen}
      />,
    );

    expect(card().dataset.voiceCardSize).toBe('card');
  });

  it('shows the live words with the unsure ones fainter', () => {
    show({ kind: 'live', said: 'merge the', pendingWords: 'payments' });

    expect(card().querySelector('[data-voice-words]')?.textContent).toBe('merge the payments');
    expect(card().querySelector('[data-voice-unsure]')?.textContent).toBe(' payments');
  });

  it('shows the alive row under the faint phrase while it works', () => {
    show({ kind: 'working', said: 'merge the payments-api branch' });

    expect(card().querySelector('[data-voice-words]')?.textContent).toBe(
      'merge the payments-api branch',
    );
    expect(card().querySelector('[data-assistant-working]')).not.toBeNull();
  });

  it('asks a question with numbered choices that pick', () => {
    show({
      kind: 'question',
      source: 'plan',
      id: 'turn-one',
      stepIndex: 0,
      sentence: 'Which branch?',
      options: ['ledger-core', 'notify-relay'],
    });

    expect(card().textContent).toContain('Which branch?');
    fireEvent.click(screen.getByText('notify-relay'));

    expect(pickCandidate).toHaveBeenCalledWith({
      planId: 'turn-one',
      stepIndex: 0,
      candidateIndex: 1,
    });
    expect(onOpen).not.toHaveBeenCalled();
  });

  it('picks an open question of the model by its turn', () => {
    show({
      kind: 'question',
      source: 'turn',
      id: 'turn-one',
      stepIndex: 0,
      sentence: 'Which one?',
      options: ['One', 'Two'],
    });

    fireEvent.click(screen.getByText('One'));

    expect(pickTurnChoice).toHaveBeenCalledWith(
      expect.objectContaining({ turnId: 'turn-one', optionIndex: 0 }),
    );
  });

  it('confirms with one filled verb and cancels', () => {
    show({
      kind: 'confirm',
      id: 'turn-one',
      stepIndex: 2,
      sentence: 'Merge payments-api into main?',
      verb: 'Merge',
    });

    fireEvent.click(screen.getByRole('button', { name: 'Merge' }));
    fireEvent.click(screen.getByRole('button', { name: /Cancel/ }));

    expect(confirmStep).toHaveBeenCalledWith({ planId: 'turn-one', stepIndex: 2 });
    expect(cancelPlan).toHaveBeenCalledWith({ planId: 'turn-one' });
  });

  it('says which word was refused, then why a step from outside text asks', () => {
    const view = {
      kind: 'confirm',
      id: 'turn-one',
      stepIndex: 0,
      sentence: 'Merge payments-api into main?',
      verb: 'Merge',
      reason: 'outsideText',
    } as const;
    show(view);
    expect(card().querySelector('[data-voice-confirm-reason]')?.textContent).toBe(
      'It asks because this conversation read text from outside the app.',
    );
    expect(card().querySelector('[data-voice-refusal]')).toBeNull();

    act(() => {
      store.setState({
        voiceConfirmWait: {
          planId: 'turn-one',
          stepIndex: 0,
          askedAt: Date.now(),
          refusedWord: 'sure',
          isCutOff: false,
        },
      });
    });

    expect(card().querySelector('[data-voice-refusal]')?.textContent).toBe(
      "“sure” isn't enough. Type “yes”.",
    );
  });

  it('shows the keys on the buttons, and hides them while you type somewhere else', () => {
    const outside = document.createElement('input');
    document.body.append(outside);
    show({ kind: 'confirm', id: 'turn-one', stepIndex: 0, sentence: 'Merge it?', verb: 'Merge' });
    const keysOf = () => [...card().querySelectorAll('kbd')].map((key) => key.textContent);
    expect(keysOf()).toEqual([shortcutGlyphs('voice.confirmStep'), 'Esc']);

    act(() => outside.focus());

    expect(keysOf()).toEqual([]);
    outside.remove();
  });

  it('opens the question at its place between the steps', () => {
    show({
      kind: 'confirm',
      id: 'turn-one',
      stepIndex: 1,
      sentence: 'Merge payments-api#318?',
      verb: 'Merge',
      steps: {
        rows: [
          { index: 0, status: 'done', text: 'Open Calendar' },
          { index: 1, status: 'needs', text: 'Merge payments-api#318' },
          { index: 2, status: 'waiting', text: 'Archive Retry the webhook' },
        ],
        more: 0,
      },
    });
    const rows = [...card().querySelectorAll('[data-card-steps] > li')];
    expect(rows).toHaveLength(3);
    expect(rows[0]?.textContent).toBe('Opened Calendar');
    expect(rows[1]?.querySelector('button')?.textContent).toContain('Merge');
    expect(rows[2]?.textContent).toBe('Archive Retry the webhook');
  });

  it('says what it did and undoes it', () => {
    show({ kind: 'done', id: 'turn-one', line: 'Filtered board by payments-api', canUndo: true });

    expect(card().textContent).toContain('Filtered board by payments-api');
    fireEvent.click(screen.getByRole('button', { name: /Undo/ }));

    expect(undoHistoryEntry).toHaveBeenCalledWith(expect.objectContaining({ entryId: 'turn-one' }));
  });

  it('has no undo for a change that cannot be undone', () => {
    show({ kind: 'done', id: 'turn-one', line: 'Opened the board', canUndo: false });

    expect(screen.queryByRole('button', { name: /Undo/ })).toBeNull();
  });

  it('answers with the sentence', () => {
    show({ kind: 'answer', id: 'turn-one', markdown: 'Two need you.' });

    expect(card().textContent).toContain('Two need you.');
  });

  it('fails with the reason and a retry', () => {
    show({ kind: 'failed', id: 'turn-one', reason: 'No model answered in time.', retry: 'turn' });

    expect(card().textContent).toContain('No model answered in time.');
    fireEvent.click(screen.getByRole('button', { name: /Retry/ }));

    expect(retryHistoryEntry).toHaveBeenCalledWith(
      expect.objectContaining({ entryId: 'turn-one' }),
    );
  });

  it('says it heard nothing', () => {
    show({ kind: 'unheard', id: 'turn-one', line: 'I did not catch that. Say it again.' });

    expect(card().textContent).toContain('I did not catch that. Say it again.');
  });

  it('closes with one icon named Close', () => {
    show({ kind: 'done', id: 'turn-one', line: 'Opened the board', canUndo: false });

    fireEvent.click(screen.getByRole('button', { name: 'Close' }));

    expect(onClose).toHaveBeenCalledTimes(1);
    expect(onOpen).not.toHaveBeenCalled();
  });

  it('opens the chat on a click that is not on a button', () => {
    show({ kind: 'answer', id: 'turn-one', markdown: 'Two need you.' });

    fireEvent.click(card());

    expect(onOpen).toHaveBeenCalledTimes(1);
  });

  it('never takes focus', () => {
    const outside = document.createElement('input');
    document.body.append(outside);
    outside.focus();

    show({
      kind: 'confirm',
      id: 'turn-one',
      stepIndex: 0,
      sentence: 'Merge payments-api into main?',
      verb: 'Merge',
    });

    expect(document.activeElement).toBe(outside);
    expect(card().querySelector('[autofocus], [tabindex]')).toBeNull();
    const press = new MouseEvent('mousedown', { bubbles: true, cancelable: true });
    screen.getByRole('button', { name: 'Merge' }).dispatchEvent(press);
    expect(press.defaultPrevented).toBe(true);
    outside.remove();
  });

  it.each([
    { kind: 'listening' },
    { kind: 'live', said: 'merge', pendingWords: 'the' },
    { kind: 'working', said: 'merge the branch' },
    {
      kind: 'question',
      source: 'plan',
      id: 'turn-one',
      stepIndex: 0,
      sentence: 'Which branch?',
      options: ['ledger-core', 'notify-relay'],
    },
    { kind: 'confirm', id: 'turn-one', stepIndex: 0, sentence: 'Merge?', verb: 'Merge' },
    { kind: 'done', id: 'turn-one', line: 'Opened the board', canUndo: true },
    { kind: 'answer', id: 'turn-one', markdown: 'Two need you.' },
    { kind: 'failed', id: 'turn-one', reason: 'No mic.', retry: 'turn' },
    { kind: 'unheard', id: 'turn-one', line: 'I did not catch that.' },
    { kind: 'notice', id: 'blocked', line: 'No mic.', action: 'openSettings' },
  ] satisfies ReadonlyArray<CardView>)('hides no browser tab in the $kind state', (view) => {
    show(view);

    expect(card().matches(OVERLAY_SELECTOR)).toBe(false);
    expect(card().querySelector(OVERLAY_SELECTOR)).toBeNull();
    expect(document.querySelector('[role="tooltip"]')).toBeNull();
  });
});
