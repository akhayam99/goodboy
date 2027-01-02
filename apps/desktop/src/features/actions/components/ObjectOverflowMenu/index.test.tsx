// @vitest-environment happy-dom

vi.mock('@tauri-apps/api/core', () => ({
  invoke: vi.fn(() => Promise.resolve(null)),
}));
vi.mock('@tauri-apps/api/event', () => ({
  listen: vi.fn(async () => () => undefined),
  emit: vi.fn(async () => undefined),
}));

import { afterEach, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
import { act, cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { Ellipsis } from '@goodboy/ui/icons';
import { findGlyph } from '@goodboy/ui/icons/testing/findGlyph';
import {
  STORE_IMPORT_TIMEOUT_MS,
  importStore,
  resetStoryStore,
  type StoryStore,
} from '../../../../store/storyHarness';
import {
  AGENT,
  SESSION,
  agentFixture,
  mountFixture,
  seedActionState,
} from '../../../../__tests__/helpers/actionFixtures';
import { tooltipTextOf } from '../../../../__tests__/helpers/tooltip';
import { ROW_MENU_TOOLTIP } from '../../rowMenuTooltip';
import { shortcutGlyphs } from '../../../../shared/keyboard/registry';
import type { ObjectTarget } from '../../types';
import { ObjectOverflowMenu } from './index';

let useAppStore: StoryStore;

beforeAll(async () => {
  useAppStore = await importStore();
}, STORE_IMPORT_TIMEOUT_MS);

beforeEach(async () => {
  await resetStoryStore();
  seedActionState({
    useAppStore,
    seed: { agents: [agentFixture({ status: 'completed' })], mounts: [mountFixture()] },
  });
});

afterEach(() => {
  cleanup();
  vi.useRealTimers();
});

const TARGET: ObjectTarget = { kind: 'agent', sessionId: SESSION, agentId: AGENT };

describe('ObjectOverflowMenu', () => {
  it('shows its trigger busy once a run of the object waits, never for a fast one', async () => {
    const key = `agent:${SESSION}:${AGENT}`;
    render(<ObjectOverflowMenu target={TARGET} label="More actions" />);
    const trigger = screen.getByRole('button', { name: 'More actions' });
    expect(trigger.getAttribute('aria-busy')).toBeNull();

    let token: number | null = null;
    act(() => {
      token = useAppStore
        .getState()
        .claimActionRun({ key, actionId: 'agent.close', choice: null, word: 'Closing…' });
    });
    expect(trigger.getAttribute('aria-busy')).toBeNull();
    await waitFor(() => expect(trigger.getAttribute('aria-busy')).toBe('true'));

    act(() => {
      if (token !== null) {
        useAppStore.getState().finishActionRun({ key, token, result: { kind: 'silent' } });
      }
    });
    await waitFor(() => expect(trigger.getAttribute('aria-busy')).toBeNull());
  });

  it('stays disabled and shows no busy mark when disabled and a run waits together', () => {
    vi.useFakeTimers();
    const key = `agent:${SESSION}:${AGENT}`;
    render(<ObjectOverflowMenu target={TARGET} label="More actions" disabled />);
    const trigger = screen.getByRole('button', { name: 'More actions' });
    act(() => {
      useAppStore
        .getState()
        .claimActionRun({ key, actionId: 'agent.close', choice: null, word: 'Closing…' });
    });
    act(() => {
      vi.advanceTimersByTime(300);
    });
    expect(trigger).toHaveProperty('disabled', true);
    expect(trigger.getAttribute('aria-busy')).toBeNull();
  });

  it('says More actions in its tooltip, and what a row adds when it is given', () => {
    const { rerender } = render(<ObjectOverflowMenu target={TARGET} label="Actions for agent" />);
    expect(
      tooltipTextOf({ element: screen.getByRole('button', { name: 'Actions for agent' }) }),
    ).toBe('More actions');

    rerender(
      <ObjectOverflowMenu target={TARGET} label="Actions for agent" tooltip={ROW_MENU_TOOLTIP} />,
    );

    expect(
      tooltipTextOf({ element: screen.getByRole('button', { name: 'Actions for agent' }) }),
    ).toBe(`More actions. Right click or ${shortcutGlyphs('menu.open')}`);
  });

  it('draws the ellipsis glyph by default, never the vertical dots', () => {
    render(<ObjectOverflowMenu target={TARGET} label="More actions" />);

    const trigger = screen.getByRole('button', { name: 'More actions' });
    expect(findGlyph({ root: trigger, icon: Ellipsis })).not.toBeNull();
    expect(trigger.querySelectorAll('svg')).toHaveLength(1);
  });

  it('is a 24px square in a list row and a 28px square in a header', () => {
    const { rerender } = render(<ObjectOverflowMenu target={TARGET} label="More actions" />);
    const row = screen.getByRole('button', { name: 'More actions' });
    expect(row.getAttribute('data-size')).toBe('compact');

    rerender(<ObjectOverflowMenu target={TARGET} label="More actions" size="control" />);
    const header = screen.getByRole('button', { name: 'More actions' });
    expect(header.getAttribute('data-size')).toBe('control');
  });

  it('draws nothing in a header when every action is left out', () => {
    const { container } = render(
      <ObjectOverflowMenu
        target={TARGET}
        label="More actions"
        size="control"
        hideWhenEmpty
        omit={[
          'agent.open',
          'agent.changes',
          'agent.message',
          'agent.rename',
          'agent.stop',
          'agent.close',
          'agent.reopen',
          'agent.model',
          'agent.copyName',
          'agent.delete',
        ]}
      />,
    );

    expect(container.firstChild).toBeNull();
    expect(screen.queryByRole('button', { name: 'More actions' })).toBeNull();
  });

  it('draws nothing in a header when a single action is left after the omissions', () => {
    const { container } = render(
      <ObjectOverflowMenu
        target={TARGET}
        label="More actions"
        size="control"
        hideWhenEmpty
        omit={[
          'agent.open',
          'agent.changes',
          'agent.message',
          'agent.rename',
          'agent.stop',
          'agent.close',
          'agent.reopen',
          'agent.model',
          'agent.moveToAuto',
          'agent.copyName',
        ]}
      />,
    );

    expect(container.firstChild).toBeNull();
    expect(screen.queryByRole('button', { name: 'More actions' })).toBeNull();
  });

  describe('with one verb left and isVerbWhenLone', () => {
    const ALL_BUT_DELETE = [
      'agent.open',
      'agent.changes',
      'agent.message',
      'agent.rename',
      'agent.stop',
      'agent.close',
      'agent.reopen',
      'agent.model',
      'agent.moveToAuto',
      'agent.copyName',
    ];

    it('is the verb itself, which still asks before it deletes', async () => {
      render(
        <ObjectOverflowMenu
          target={TARGET}
          label="More actions"
          isVerbWhenLone
          omit={ALL_BUT_DELETE}
        />,
      );

      expect(screen.queryByRole('button', { name: 'More actions' })).toBeNull();
      const verb = screen.getByRole('button', { name: 'Delete agent' });
      expect(verb.tabIndex).toBe(0);
      expect(verb.getAttribute('aria-haspopup')).toBe('dialog');
      fireEvent.click(verb);
      await screen.findByRole('dialog');
    });

    it('draws nothing when no verb is left, never an empty menu', () => {
      const { container } = render(
        <ObjectOverflowMenu
          target={TARGET}
          label="More actions"
          isVerbWhenLone
          omit={[...ALL_BUT_DELETE, 'agent.delete']}
        />,
      );

      expect(container.firstChild).toBeNull();
    });

    it('stays a menu with two verbs', () => {
      render(
        <ObjectOverflowMenu
          target={TARGET}
          label="More actions"
          isVerbWhenLone
          omit={ALL_BUT_DELETE.filter((id) => id !== 'agent.rename')}
        />,
      );

      expect(screen.getByRole('button', { name: 'More actions' })).toBeDefined();
    });
  });

  it('keeps the header menu when two actions are left after the omissions', () => {
    render(
      <ObjectOverflowMenu
        target={TARGET}
        label="More actions"
        size="control"
        hideWhenEmpty
        omit={[
          'agent.open',
          'agent.changes',
          'agent.message',
          'agent.stop',
          'agent.close',
          'agent.reopen',
          'agent.model',
        ]}
      />,
    );

    expect(screen.getByRole('button', { name: 'More actions' })).toBeDefined();
  });

  it('hands a confirming action to the page instead of confirming inside the menu', () => {
    const onArm = vi.fn();
    render(
      <ObjectOverflowMenu target={TARGET} label="More actions" size="control" onArm={onArm} />,
    );

    fireEvent.click(screen.getByRole('button', { name: 'More actions' }));
    fireEvent.click(screen.getByRole('menuitem', { name: /Delete agent/ }));

    expect(onArm).toHaveBeenCalledTimes(1);
    expect(onArm.mock.calls[0]?.[0].action.id).toBe('agent.delete');
    expect(screen.queryByRole('group', { name: /^Delete the / })).toBeNull();
  });

  it('caps a menu of long rebase stops at the menu width and clamps their detail', () => {
    const verbs = [
      {
        id: 'stop-a',
        label: 'Rebase of hl/feat-center-members-page stopped',
        description: 'Conflict in SideBarFooter.tsx, PastDue.tsx and 3 more',
        run: vi.fn(),
      },
      {
        id: 'stop-b',
        label: 'Rebase of hl/feat-center-profile-page stopped',
        description: 'Origin moved',
        run: vi.fn(),
      },
    ];
    render(
      <ObjectOverflowMenu
        target={{ kind: 'actionCard', sessionId: SESSION, verbs }}
        label="More options for Rebase ledger-core"
        size="control"
        hideWhenEmpty
        minEntries={1}
      />,
    );

    fireEvent.click(screen.getByRole('button', { name: 'More options for Rebase ledger-core' }));

    const popup = document.querySelector<HTMLElement>('[data-dropdown-portal] > *');
    expect(popup?.style.maxWidth).toMatch(/^\d+px$/);
    expect(Number.parseFloat(popup?.style.maxWidth ?? '0')).toBeLessThanOrEqual(384);
    const row = screen.getByRole('menuitem', {
      name: /Rebase of hl\/feat-center-members-page stopped/,
    });
    expect(row.textContent).toContain('Conflict in SideBarFooter.tsx, PastDue.tsx and 3 more');
  });
});
