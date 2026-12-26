// @vitest-environment happy-dom
vi.mock('@tauri-apps/api/core', async () =>
  (await import('../../store/storyHarness')).tauriCoreModuleMock(),
);
vi.mock('@tauri-apps/api/event', async () =>
  (await import('../../store/storyHarness')).tauriEventModuleMock(),
);

import { afterEach, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
import { act, cleanup, fireEvent, render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import {
  brandId,
  type AgentId,
  type IsoDateTime,
  type ProviderRunId,
  type Session,
} from '@goodboy/types';
import { anAgent, aSession } from '@goodboy/types/testing';
import { ContextMenu, POPOVER_WIDTH_PX, SHELL_GUTTER_PX } from '@goodboy/ui';
import { ToastProvider } from '../../shared/components/Toast';
import { ObjectMenuProvider } from '../../features/actions/components/ObjectMenuProvider';
import {
  aDelegation,
  FIXTURE_ROOT,
  FIXTURE_SESSION,
} from '../../features/auto/testing/autoViewFixtures';
import { AgentRow } from '../../features/auto/chat/AgentRow';
import { delegationCardOf } from '../../features/auto/chat/delegationCardOf';
import { FilterButton } from '../../shared/components/FilterButton';
import { RoutingPicker } from '../../shared/components/RoutingPicker';
import { ModelControlChip } from '../../shared/components/ModelControlChip';
import {
  importStore,
  resetStoryStore,
  STORE_IMPORT_TIMEOUT_MS,
  type StoryStore,
} from '../../store/storyHarness';

let useAppStore: StoryStore;

const VIEWPORT = { width: 1024, height: 640 };
const MARGIN = SHELL_GUTTER_PX;
const POPUP_HEIGHT = 320;
const LONG_TITLE =
  'Reconcile every duplicated credit in the Harborline ledger export before the Northwind close';

const SESSION: Session = aSession({ goal: 'Close the Northwind books' });

const PROVIDERS = JSON.parse(
  JSON.stringify(
    ['anthropic', 'codex'].map((id) => ({
      id,
      binary: id,
      label: id,
      error: null,
      docsUrl: '',
      version: '1.0.0',
      identity: null,
      connection: 'connected',
      capabilities: { models: [], efforts: [], features: [] },
    })),
  ),
);

type Corner = 'bottom-right' | 'top-left';

const TRIGGER_AT: Record<Corner, DOMRect> = {
  'bottom-right': new DOMRect(VIEWPORT.width - 64, VIEWPORT.height - 40, 56, 28),
  'top-left': new DOMRect(4, 4, 56, 28),
};

type PlacementParams = {
  readonly corner: Corner;
};

const ORIGINAL_SIZE = { width: window.innerWidth, height: window.innerHeight };

const stubLayout = ({ corner }: PlacementParams): void => {
  Object.defineProperty(window, 'innerWidth', { value: VIEWPORT.width, configurable: true });
  Object.defineProperty(window, 'innerHeight', { value: VIEWPORT.height, configurable: true });
  vi.spyOn(HTMLElement.prototype, 'getBoundingClientRect').mockImplementation(function (
    this: HTMLElement,
  ) {
    const isPopup = this.matches('[role="dialog"], [role="menu"], [role="listbox"]');
    if (!isPopup) {
      return TRIGGER_AT[corner];
    }
    const token = / w-(\d+) /.exec(` ${this.className} `);
    const width = token === null ? POPOVER_WIDTH_PX.standard : Number(token[1]) * 4;
    return new DOMRect(0, 0, width, POPUP_HEIGHT);
  });
};

type PopupBoxParams = {
  readonly popup: HTMLElement;
};

const boxOf = ({ popup }: PopupBoxParams) => ({
  left: Number.parseFloat(popup.style.left),
  top: popup.style.top === '' ? null : Number.parseFloat(popup.style.top),
  bottom: popup.style.bottom === '' ? null : Number.parseFloat(popup.style.bottom),
  maxWidth: Number.parseFloat(popup.style.maxWidth),
  maxHeight: Number.parseFloat(popup.style.maxHeight),
  width: / w-(\d+) /.exec(` ${popup.className} `),
});

type FamilyParams = {
  readonly popup: HTMLElement;
  readonly widthPx: number;
};

const expectInsideTheWindow = ({ popup, widthPx }: FamilyParams): void => {
  const box = boxOf({ popup });
  expect(box.left).toBeGreaterThanOrEqual(MARGIN);
  expect(box.left + widthPx).toBeLessThanOrEqual(VIEWPORT.width - MARGIN);
  expect(box.maxWidth).toBeLessThanOrEqual(VIEWPORT.width - MARGIN * 2);
  expect(box.maxHeight).toBeLessThanOrEqual(VIEWPORT.height - MARGIN * 2);
  expect(Object.values(POPOVER_WIDTH_PX)).toContain(widthPx);
  expect(Number(box.width?.[1]) * 4).toBe(widthPx);
};

beforeAll(async () => {
  useAppStore = await importStore();
}, STORE_IMPORT_TIMEOUT_MS);

beforeEach(async () => {
  await resetStoryStore();
  useAppStore.setState({ sessions: [SESSION], providers: PROVIDERS });
});

afterEach(() => {
  cleanup();
  vi.restoreAllMocks();
  Object.defineProperty(window, 'innerWidth', { value: ORIGINAL_SIZE.width, configurable: true });
  Object.defineProperty(window, 'innerHeight', { value: ORIGINAL_SIZE.height, configurable: true });
});

describe('a popover opens beside its trigger and stays inside the window', () => {
  it('opens the model picker on the wide width from the scale, upward at the bottom edge', () => {
    stubLayout({ corner: 'bottom-right' });
    const route = { provider: 'anthropic', model: 'opus', effort: 'high' } as const;
    render(
      <ModelControlChip
        connectedProviders={['anthropic', 'codex']}
        effective={route}
        suggestion={route}
        isOverridden={false}
        onChange={vi.fn()}
      />,
    );

    fireEvent.click(screen.getByRole('button', { name: /^Model/ }));
    const popup = screen.getByRole('dialog', { name: 'Model' });
    const box = boxOf({ popup });

    expect(box.bottom).not.toBeNull();
    expect(box.top).toBeNull();
    expectInsideTheWindow({ popup, widthPx: POPOVER_WIDTH_PX.wide });
  });

  it('keeps a menu on a row inside the window when it opens at the bottom right corner', () => {
    stubLayout({ corner: 'bottom-right' });
    vi.spyOn(HTMLElement.prototype, 'offsetWidth', 'get').mockReturnValue(220);
    vi.spyOn(HTMLElement.prototype, 'offsetHeight', 'get').mockReturnValue(120);
    const rect = TRIGGER_AT['bottom-right'];
    render(
      <ContextMenu
        label="Agent actions"
        point={{ x: rect.left + 20, y: rect.top + 10 }}
        entries={[
          { kind: 'item', key: 'open', label: 'Open the agent', onSelect: vi.fn() },
          { kind: 'item', key: 'stop', label: 'Stop this agent', onSelect: vi.fn() },
        ]}
        onClose={vi.fn()}
      />,
    );

    const menu = document.querySelector<HTMLElement>('[data-context-menu]');
    if (menu === null) {
      throw new Error('the menu did not open');
    }
    const left = Number.parseFloat(menu.style.left);
    const top = Number.parseFloat(menu.style.top);

    expect(left).toBeGreaterThanOrEqual(MARGIN);
    expect(top).toBeGreaterThanOrEqual(MARGIN);
    expect(left).toBeLessThan(rect.left + 20);
    expect(top).toBeLessThan(rect.top + 10);
  });
});

const STARTED = brandId<IsoDateTime>({ value: '2026-10-29T09:00:00.000Z' });
const CHILD = brandId<AgentId>({ value: 'agent-impl' });

const cutTextEverywhere = (): void => {
  vi.spyOn(HTMLElement.prototype, 'scrollWidth', 'get').mockReturnValue(320);
  vi.spyOn(HTMLElement.prototype, 'clientWidth', 'get').mockReturnValue(120);
};

type ShowChildParams = {
  readonly onOpen: () => void;
};

describe('a cut title in a row is reachable by hover and by keyboard', () => {
  beforeEach(() => {
    useAppStore.setState({
      sessionPhaseRuns: {
        [FIXTURE_SESSION]: [
          anAgent({
            id: CHILD,
            sessionId: FIXTURE_SESSION,
            name: LONG_TITLE,
            status: 'running',
            kind: 'implementer',
          }),
        ],
      },
      agentTurnState: {
        [CHILD]: {
          kind: 'running',
          runId: brandId<ProviderRunId>({ value: 'run-impl' }),
          startedAt: STARTED,
        },
      },
    });
  });

  const showChild = ({ onOpen }: ShowChildParams) => {
    const delegation = aDelegation({ key: 'impl', role: 'implementer', state: 'running' });
    const card = delegationCardOf({
      isReplaced: false,
      isLeadActive: false,
      delegation,
      childAgent: null,
    });
    render(
      <ToastProvider>
        <ObjectMenuProvider>
          <AgentRow
            sessionId={FIXTURE_SESSION}
            rootAgentId={FIXTURE_ROOT}
            delegation={delegation}
            card={card}
            name={LONG_TITLE}
            revision={null}
            isNotOk={false}
            waitText="Waiting"
            estimateKey={null}
            artifacts={[]}
            onOpen={onOpen}
            onOpenArtifact={vi.fn()}
          />
        </ObjectMenuProvider>
      </ToastProvider>,
    );
    return { title: screen.getByText(LONG_TITLE), tip: LONG_TITLE };
  };

  it('opens the full title in a tooltip on hover and still opens the row from a click on it', () => {
    cutTextEverywhere();
    const onOpen = vi.fn();
    const { title, tip } = showChild({ onOpen });

    vi.useFakeTimers();
    fireEvent.mouseEnter(title);
    act(() => {
      vi.advanceTimersByTime(400);
    });
    vi.useRealTimers();

    expect(screen.getByRole('tooltip').textContent).toBe(tip);
    fireEvent.click(title);
    expect(onOpen).toHaveBeenCalledTimes(1);
  });

  it('opens the same tooltip when the keyboard reaches the cut title, with no delay', async () => {
    cutTextEverywhere();
    const user = userEvent.setup();
    const { title, tip } = showChild({ onOpen: vi.fn() });

    await user.tab();
    await user.tab();

    expect(document.activeElement).toBe(title);
    expect(screen.getByRole('tooltip').textContent).toBe(tip);
    await user.keyboard('{Escape}');
    expect(screen.queryByRole('tooltip')).toBeNull();
  });

  it('keeps a title that fits out of the tab order and shows no tooltip', async () => {
    vi.spyOn(HTMLElement.prototype, 'scrollWidth', 'get').mockReturnValue(100);
    vi.spyOn(HTMLElement.prototype, 'clientWidth', 'get').mockReturnValue(100);
    const user = userEvent.setup();
    const { title } = showChild({ onOpen: vi.fn() });

    await user.tab();
    await user.tab();

    expect(document.activeElement).not.toBe(title);
    expect(screen.queryByRole('tooltip')).toBeNull();
  });
});

describe('a trigger never labels itself over its own popover', () => {
  it('shows its tooltip while closed and keeps it away once the popover is open', () => {
    render(
      <FilterButton popoverLabel="Filter the agents" activeCount={0} facets={<p>Facets</p>} />,
    );
    const trigger = screen.getByRole('button', { name: 'Filters' });

    vi.useFakeTimers();
    fireEvent.mouseEnter(trigger);
    act(() => {
      vi.advanceTimersByTime(400);
    });
    expect(screen.getByRole('tooltip').textContent).toBe('Filters');
    fireEvent.mouseLeave(trigger);

    fireEvent.click(trigger);
    screen.getByRole('dialog', { name: 'Filter the agents' });
    fireEvent.mouseEnter(trigger);
    act(() => {
      vi.advanceTimersByTime(1_000);
    });
    vi.useRealTimers();

    expect(screen.queryByRole('tooltip')).toBeNull();
  });
});

describe('a routing pill follows the same rules', () => {
  it('keeps the label of the routing pill away from its own popover', () => {
    render(
      <RoutingPicker
        connectedProviders={['anthropic', 'codex']}
        provider="anthropic"
        model="claude-opus-5"
        effort={{ editable: true, value: 'high' }}
        disabled={false}
        ariaLabel="routing"
        variant="pill"
        onChange={vi.fn()}
      />,
    );
    const trigger = screen.getByRole('button', { name: /^routing:/ });

    fireEvent.click(trigger);
    screen.getByRole('dialog', { name: 'routing' });
    vi.useFakeTimers();
    fireEvent.mouseEnter(trigger);
    act(() => {
      vi.advanceTimersByTime(1_000);
    });
    vi.useRealTimers();

    expect(screen.queryByRole('tooltip')).toBeNull();
  });
});
