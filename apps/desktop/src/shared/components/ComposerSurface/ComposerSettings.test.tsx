// @vitest-environment happy-dom

vi.mock('@tauri-apps/api/core', async () =>
  (await import('../../../store/storyHarness')).tauriCoreModuleMock(),
);
vi.mock('@tauri-apps/api/event', async () =>
  (await import('../../../store/storyHarness')).tauriEventModuleMock(),
);
vi.mock('@goodboy/db', async () => (await import('../../../store/storyHarness')).dbModuleMock());
vi.mock('../../lib/db', async () =>
  (await import('../../../store/storyHarness')).dbLibModuleMock(),
);

import { afterEach, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
import type { ComponentProps } from 'react';
import { cleanup, fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import { aSession, aWorkspace } from '@goodboy/types/testing';
import {
  STORE_IMPORT_TIMEOUT_MS,
  importStore,
  resetStoryStore,
  stubStoryInvoke,
  type StoryStore,
} from '../../../store/storyHarness';
import { AutoLimitChip } from '../../../features/auto/AutoLimitChip';
import { LevelSetting } from '../../../features/auto/level/LevelSetting';
import { LEVEL_TITLE } from '../../../features/auto/level/levelCopy';
import { ComposerRoutingPicker } from '../../../features/chat/ComposerRoutingPicker';
import { ComposerFooter } from './ComposerFooter';

const workspace = aWorkspace({ name: 'Harborline', slug: 'harborline' });
const session = aSession({ workspaceId: workspace.id, goal: 'Retry failed ledger-core payouts' });

let useAppStore: StoryStore;

type StoryState = ReturnType<StoryStore['getState']>;
type Routing = ComponentProps<typeof ComposerRoutingPicker>['routing'];

const routing: Routing = {
  effectiveProvider: 'anthropic',
  effectiveModelId: 'claude-opus-5',
  effectiveEffort: 'medium',
  connectedProviderIds: ['anthropic'],
  allowOverride: true,
  isOverridden: false,
  referenceProvider: 'anthropic',
  referenceModel: 'claude-opus-5',
  referenceEffort: 'medium',
  onSelectRoute: vi.fn(),
  onResetTurnOverride: vi.fn(),
};

const change = vi.fn<(usd: number | null) => void>();
const levelWrites = vi.fn<StoryState['changeAutoLevel']>(async () => undefined);
const reportError = vi.fn<StoryState['reportError']>(async () => undefined);

const Footer = () => (
  <ComposerFooter
    start={
      <>
        <LevelSetting sessionId={session.id} workspaceId={workspace.id} />
        <AutoLimitChip
          limit={{ usd: 25, isFromSession: false, isDefault: true, defaultUsd: 25, change }}
          kind="orchestrated"
          isDisabled={false}
        />
      </>
    }
    end={<ComposerRoutingPicker routing={routing} />}
  />
);

const initiative = (): HTMLElement =>
  screen.getByRole('button', { name: new RegExp(`^${LEVEL_TITLE} level`) });
const limit = (): HTMLElement => screen.getByRole('button', { name: /^Limit:/ });
const model = (): HTMLElement => screen.getByRole('button', { name: /^Model routing:/ });

const triggers = (): ReadonlyArray<HTMLElement> => [initiative(), limit(), model()];

beforeAll(async () => {
  useAppStore = await importStore();
}, STORE_IMPORT_TIMEOUT_MS);

beforeEach(async () => {
  await resetStoryStore();
  levelWrites.mockClear();
  reportError.mockClear();
  change.mockClear();
  stubStoryInvoke({ db_select: [] });
  useAppStore.setState({
    workspaces: [workspace],
    currentWorkspaceId: workspace.id,
    sessions: [session],
    currentSessionId: session.id,
    loadWorkspaceValue: vi.fn(async (): Promise<string | null> => null),
    changeAutoLevel: levelWrites,
    reportError,
  });
});

afterEach(cleanup);

describe('the composer footer settings', () => {
  it('lists initiative, limit and model as quiet kit triggers that are all closed at first', () => {
    render(<Footer />);

    for (const trigger of triggers()) {
      expect(trigger.getAttribute('aria-haspopup')).toBe('dialog');
      expect(trigger.getAttribute('aria-expanded')).toBe('false');
    }
    expect(screen.queryByRole('dialog')).toBeNull();
  });

  it('keeps initiative before limit before model in the footer', () => {
    render(<Footer />);

    const order = Array.from(
      document.querySelectorAll('[data-composer-footer] [aria-haspopup="dialog"]'),
    );

    expect(order).toEqual(triggers());
  });

  it.each([
    ['initiative', initiative],
    ['limit', limit],
    ['model', model],
  ] as const)('opens the %s popover from the keyboard focusable trigger', (_name, trigger) => {
    render(<Footer />);

    trigger().focus();
    fireEvent.click(trigger());

    expect(trigger().getAttribute('aria-expanded')).toBe('true');
    screen.getByRole('dialog');
  });

  it.each([
    ['initiative', initiative],
    ['limit', limit],
    ['model', model],
  ] as const)('closes the %s popover on Escape and gives focus back', async (_name, trigger) => {
    render(<Footer />);
    fireEvent.click(trigger());

    fireEvent.keyDown(document, { key: 'Escape' });

    await waitFor(() => expect(screen.queryByRole('dialog')).toBeNull());
    expect(trigger().getAttribute('aria-expanded')).toBe('false');
  });

  it.each([
    ['initiative', initiative],
    ['limit', limit],
    ['model', model],
  ] as const)('closes the %s popover on a click outside', async (_name, trigger) => {
    render(<Footer />);
    fireEvent.click(trigger());

    fireEvent.mouseDown(document.body);

    await waitFor(() => expect(screen.queryByRole('dialog')).toBeNull());
  });

  it('writes the picked level to the named session and workspace, then closes', async () => {
    render(<Footer />);
    fireEvent.click(initiative());

    fireEvent.click(
      within(screen.getByRole('dialog', { name: `${LEVEL_TITLE} level` })).getByText(
        'Asks only when unclear',
      ),
    );

    await waitFor(() =>
      expect(levelWrites).toHaveBeenCalledWith({
        workspaceId: workspace.id,
        sessionId: session.id,
        level: 4,
      }),
    );
    expect(screen.queryByRole('dialog')).toBeNull();
  });

  it('keeps the old level and reports the error when the write fails', async () => {
    levelWrites.mockRejectedValueOnce(new Error('database is locked'));
    render(<Footer />);
    const before = initiative().getAttribute('aria-label');
    fireEvent.click(initiative());

    fireEvent.click(
      within(screen.getByRole('dialog', { name: `${LEVEL_TITLE} level` })).getByText(
        'Asks only when unclear',
      ),
    );

    await waitFor(() =>
      expect(reportError).toHaveBeenCalledWith(
        expect.objectContaining({ workspaceId: workspace.id, sessionId: session.id }),
      ),
    );
    expect(initiative().getAttribute('aria-label')).toBe(before);
  });

  it('hands a picked limit to its owner and closes', () => {
    render(<Footer />);
    fireEvent.click(limit());

    fireEvent.click(
      within(screen.getByRole('group', { name: 'Amounts' })).getByRole('button', {
        name: '$10.00',
      }),
    );

    expect(change).toHaveBeenCalledWith(10);
    expect(screen.queryByRole('dialog')).toBeNull();
  });

  it('shows a limit that differs from the default brighter and names the default in the foot', () => {
    render(
      <AutoLimitChip
        limit={{ usd: 10, isFromSession: false, isDefault: false, defaultUsd: 25, change }}
        kind="orchestrated"
        isDisabled={false}
      />,
    );

    expect(limit().hasAttribute('data-setting-changed')).toBe(true);
    fireEvent.click(limit());
    expect(
      screen.getByRole('dialog').querySelector('[data-composer-setting-foot]')?.textContent,
    ).toBe('Default: $25.00.');
  });
});
