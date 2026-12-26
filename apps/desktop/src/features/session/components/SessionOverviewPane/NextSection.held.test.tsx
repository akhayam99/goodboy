// @vitest-environment happy-dom
vi.mock('@tauri-apps/api/core', async () =>
  (await import('../../../../store/storyHarness')).tauriCoreModuleMock(),
);
vi.mock('@tauri-apps/api/event', async () =>
  (await import('../../../../store/storyHarness')).tauriEventModuleMock(),
);

import { afterEach, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { brandId, type AgentId, type SessionId } from '@goodboy/types';
import { aSession } from '@goodboy/types/testing';
import {
  STORE_IMPORT_TIMEOUT_MS,
  importStore,
  resetStoryStore,
} from '../../../../store/storyHarness';
import { actionCardsOf, type AutoActionTarget } from '../../central/next/actionCardsOf';
import type { ActionCardActions } from '../../central/next/useActionCardActions';
import { useHeldSlots } from '../../../../shared/hooks/useHeldSlots';
import type { HeldMode } from '../../../../shared/hooks/useHeldSlots/heldMode';
import { IDLE_HOLD } from '../../testing/idleHold';
import { NextSection } from './NextSection';

const SESSION_ID = brandId<SessionId>({ value: 'session-harborline' });

beforeAll(async () => {
  await importStore();
}, STORE_IMPORT_TIMEOUT_MS);

beforeEach(async () => {
  await resetStoryStore();
});

afterEach(cleanup);

const targetOf = (kind: AutoActionTarget['kind']): AutoActionTarget => ({
  agentId: brandId<AgentId>({ value: `agent-${kind}` }),
  rootAgentId: brandId<AgentId>({ value: 'agent-lead' }),
  role: 'Planner',
  kind,
  noun: 'Planner',
  reason: 'The provider refused.',
  reasonCode: null,
  mountId: null,
  plan: null,
  canRetry: true,
});

const actionsFor: ActionCardActions['actionsFor'] = () => ({
  main: {
    label: 'Retry',
    run: () => undefined,
    isBusy: false,
    isDisabled: false,
    picker: null,
    ariaLabel: undefined,
    confirmRole: null,
    confirm: null,
  },
  second: null,
  failure: null,
  isBusy: false,
  agentKind: null,
  menu: null,
  foldedTarget: null,
});

const cardsOf = (kinds: ReadonlyArray<AutoActionTarget['kind']>) =>
  actionCardsOf({ owners: [], suggestions: [], autoTargets: kinds.map((kind) => targetOf(kind)) });

const SESSION = aSession({ id: SESSION_ID });

type ViewParams = {
  readonly kinds: ReadonlyArray<AutoActionTarget['kind']>;
  readonly mode: HeldMode;
};

const Next = ({ kinds, mode }: ViewParams) => {
  const { slots } = useHeldSlots({
    items: cardsOf(kinds),
    keyOf: ({ item }) => item.id,
    mode,
  });
  return (
    <NextSection
      session={SESSION}
      slots={slots}
      mode={mode}
      noticesView={null}
      goalOffer={null}
      actionsFor={actionsFor}
      hasFilledMove={false}
      isReading={false}
      hold={IDLE_HOLD}
    />
  );
};

const moves = (): ReadonlyArray<string | null> =>
  [...document.querySelectorAll('[data-move]')].map((move) => move.getAttribute('data-move'));

describe('Next, held under the pointer', () => {
  it('leaves the order alone while the pointer is below, and draws the arrival once it leaves', () => {
    const view = render(<Next kinds={['failed']} mode="frozen" />);

    view.rerender(<Next kinds={['approve', 'failed']} mode="frozen" />);
    expect(moves()).toEqual(['auto:agent-failed:failed']);

    view.rerender(<Next kinds={['approve', 'failed']} mode="free" />);
    expect(moves()).toEqual(['auto:agent-approve:approve', 'auto:agent-failed:failed']);
  });

  it('draws an arrival last while the pointer is in Next itself, so nothing under it moves', () => {
    const view = render(<Next kinds={['failed']} mode="own" />);

    view.rerender(<Next kinds={['approve', 'failed']} mode="own" />);

    expect(moves()).toEqual(['auto:agent-failed:failed', 'auto:agent-approve:approve']);
  });

  it('keeps a step that went away by itself, disabled, until the pointer leaves', () => {
    const view = render(<Next kinds={['failed']} mode="own" />);

    view.rerender(<Next kinds={[]} mode="own" />);
    expect(screen.getByRole('button', { name: 'Retry' }).hasAttribute('disabled')).toBe(true);

    view.rerender(<Next kinds={[]} mode="free" />);
    expect(moves()).toEqual([]);
  });

  it('lets a step you pressed go as soon as the press is over', () => {
    const view = render(<Next kinds={['failed']} mode="own" />);
    fireEvent.click(screen.getByRole('button', { name: 'Retry' }));

    view.rerender(<Next kinds={[]} mode="frozen" />);
    expect(moves()).toHaveLength(1);

    view.rerender(<Next kinds={[]} mode="own" />);
    expect(moves()).toEqual([]);
  });

  it('shows three steps and the rest behind a count', () => {
    render(<Next kinds={['failed', 'approve', 'blocked', 'timedOut']} mode="free" />);
    expect(moves()).toHaveLength(3);

    fireEvent.click(screen.getByRole('button', { name: '1 more next steps' }));

    expect(moves()).toHaveLength(4);
    screen.getByRole('button', { name: 'Show fewer next steps' });
  });
});
