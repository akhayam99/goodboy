// @vitest-environment happy-dom
vi.mock('@tauri-apps/api/core', async () =>
  (await import('../../../../store/storyHarness')).tauriCoreModuleMock(),
);
vi.mock('@tauri-apps/api/event', async () =>
  (await import('../../../../store/storyHarness')).tauriEventModuleMock(),
);

import { afterEach, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
import { cleanup, render, screen } from '@testing-library/react';
import { brandId, type AgentId, type MountId, type SessionId } from '@goodboy/types';
import {
  STORE_IMPORT_TIMEOUT_MS,
  importStore,
  resetStoryStore,
} from '../../../../store/storyHarness';
import type { PointerHold } from '../../../../shared/hooks/usePointerHold';
import { actionCardsOf, type AutoActionTarget } from '../../central/next/actionCardsOf';
import type { ActionCardActions } from '../../central/next/useActionCardActions';
import { NextSection } from './NextSection';

const SESSION_ID = brandId<SessionId>({ value: 'session-harborline' });
const NO_FAILED: ReadonlySet<MountId> = new Set();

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

const HANDLERS: PointerHold['handlers'] = {
  ref: () => undefined,
  onPointerEnter: () => undefined,
  onPointerLeave: () => undefined,
  onPointerDown: () => undefined,
};

type ViewParams = {
  readonly kinds: ReadonlyArray<AutoActionTarget['kind']>;
  readonly isHeld: boolean;
  readonly isReading?: boolean;
};

const viewOf = ({ kinds, isHeld, isReading = false }: ViewParams) => (
  <NextSection
    sessionId={SESSION_ID}
    cards={cardsOf(kinds)}
    actionsFor={actionsFor}
    hasFilledMove={false}
    isReading={isReading}
    failedMountIds={NO_FAILED}
    onRetryRead={() => undefined}
    hold={{ isHeld, handlers: HANDLERS }}
  />
);

const moveCount = () => document.querySelectorAll('[data-move]').length;

describe('NextSection, held under the pointer', () => {
  it('keeps the order and the count while a move lands during the hold', () => {
    const view = render(viewOf({ kinds: ['failed'], isHeld: true }));

    view.rerender(viewOf({ kinds: ['timedOut', 'failed'], isHeld: true }));

    expect(moveCount()).toBe(1);
  });

  it('draws the landed move once the pointer leaves', () => {
    const view = render(viewOf({ kinds: ['failed'], isHeld: true }));
    view.rerender(viewOf({ kinds: ['timedOut', 'failed'], isHeld: true }));

    view.rerender(viewOf({ kinds: ['timedOut', 'failed'], isHeld: false }));

    expect(moveCount()).toBe(2);
  });

  it('draws a move that went away disabled in the same place until the pointer leaves', () => {
    const view = render(viewOf({ kinds: ['failed'], isHeld: true }));

    view.rerender(viewOf({ kinds: [], isHeld: true }));

    expect(moveCount()).toBe(1);
    expect(screen.getByRole('button', { name: 'Retry' }).hasAttribute('disabled')).toBe(true);
    view.rerender(viewOf({ kinds: [], isHeld: false }));
    expect(moveCount()).toBe(0);
  });

  it('keeps the reading row where a deferred move will land', () => {
    const view = render(viewOf({ kinds: [], isHeld: true, isReading: true }));

    view.rerender(viewOf({ kinds: ['failed'], isHeld: true, isReading: false }));

    expect(moveCount()).toBe(0);
    screen.getByLabelText('Reading the branches');
  });
});
