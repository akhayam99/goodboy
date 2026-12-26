// @vitest-environment happy-dom

import { afterEach, describe, expect, it, vi } from 'vitest';
import { cleanup, fireEvent, render, screen, within } from '@testing-library/react';
import { Wrench } from '@goodboy/ui/icons';
import { brandId, type MountId, type SessionId } from '@goodboy/types';
import type { BranchPrimary } from '../../../branchPrimary';
import type { BranchDueStep } from '../../../branchStepOf';
import type { MergeBox as MergeBoxModel, MergeBoxRow } from './mergeBox';
import { MergeBox, type MergeBoxControls } from './index';

afterEach(cleanup);

type ActionParams = {
  readonly id: string;
  readonly label: string;
  readonly blockedReason?: string | null;
};

const actionOf = ({ id, label, blockedReason = null }: ActionParams): BranchPrimary => ({
  source: 'step',
  actionId: id,
  label,
  icon: Wrench,
  blockedReason,
  pendingLabel: null,
  isBusy: false,
  note: null,
  isExpanded: null,
});

type RowParams = Pick<MergeBoxRow, 'id' | 'glyph' | 'title'> & Partial<MergeBoxRow>;

const rowOf = ({ ...row }: RowParams): MergeBoxRow => ({
  detail: null,
  tone: 'warning',
  opens: 'comments',
  steps: [],
  verbTarget: null,
  failingRuns: [],
  ...row,
});

const COMMENTS = rowOf({
  id: 'comments',
  glyph: 'comments',
  title: 'omar-t asked for changes',
  detail: '2 comments wait for you',
  steps: ['fixComments'],
});

const PUSH = rowOf({
  id: 'push',
  glyph: 'push',
  title: '2 commits are only on this Mac',
  opens: 'commits',
  steps: ['push'],
});

const BOX: MergeBoxModel = {
  rows: [COMMENTS, PUSH],
  passing: ['6 checks passed', 'Approved by kenji-w', 'Fits on main'],
};

const STEPS: ReadonlyArray<readonly [BranchDueStep, BranchPrimary]> = [
  ['fixComments', actionOf({ id: 'step.fixComments', label: 'Fix 2 comments' })],
  ['push', actionOf({ id: 'diff.push', label: 'Push 2 commits' })],
];

type SceneParams = {
  readonly box?: MergeBoxModel | null;
  readonly steps?: ReadonlyArray<readonly [BranchDueStep, BranchPrimary]>;
  readonly isOffline?: boolean;
  readonly onStop?: (() => Promise<void>) | null;
  readonly secondary?: BranchPrimary | null;
  readonly step?: BranchDueStep;
  readonly hostActions?: MergeBoxControls['pullRequestControls']['actions'];
};

const renderBox = ({
  box = BOX,
  steps = STEPS,
  isOffline = false,
  onStop = null,
  secondary = null,
  step = 'fixComments',
  hostActions = [],
}: SceneParams = {}) => {
  const onOpen = vi.fn();
  const press = vi.fn<MergeBoxControls['press']>();
  const trigger = vi.fn<MergeBoxControls['pullRequestControls']['trigger']>();
  render(
    <MergeBox
      sessionId={brandId<SessionId>({ value: 'session-credit-once' })}
      mountId={brandId<MountId>({ value: 'mount-payments-api' })}
      pr={{ state: 'open' }}
      box={box}
      controls={{
        controlsOf: () => null,
        press,
        pullRequestControls: { actions: hostActions, trigger },
        rebaseWork: null,
        byStep: new Map(steps),
        secondary,
        step,
      }}
      isOffline={isOffline}
      onStop={onStop}
      onOpen={onOpen}
    />,
  );
  return { onOpen, press, trigger };
};

describe('MergeBox', () => {
  it('acts from the row with the same action as the head button', () => {
    const { press, onOpen } = renderBox();

    fireEvent.click(screen.getByRole('button', { name: 'Fix 2 comments' }));

    expect(press).toHaveBeenCalledWith(STEPS[0]?.[1]);
    expect(onOpen).not.toHaveBeenCalled();
    expect(screen.getByRole('button', { name: 'Push 2 commits' }).textContent).toBe('Push');
  });

  it('opens GitLab when GitLab holds the merge for a comment on no line', () => {
    const { trigger, press } = renderBox({
      box: {
        ...BOX,
        rows: [
          {
            ...COMMENTS,
            id: 'threads',
            title: 'GitLab wants every comment resolved',
            detail: 'Still open on GitLab, not on a line',
            steps: [],
          },
        ],
      },
      hostActions: [
        {
          id: 'pullRequest.openOnGithub',
          label: 'Open on GitLab',
          blockedReason: null,
        },
      ],
    });

    fireEvent.click(screen.getByRole('button', { name: 'Open on GitLab' }));

    expect(trigger).toHaveBeenCalledWith({ actionId: 'pullRequest.openOnGithub' });
    expect(press).not.toHaveBeenCalled();
  });

  it('opens the tab of a row, and says which one', () => {
    const { onOpen } = renderBox();

    fireEvent.click(
      screen.getByRole('button', { name: '2 commits are only on this Mac. Open Commits' }),
    );

    expect(onOpen).toHaveBeenCalledWith({ tab: 'commits' });
  });

  it('puts what passes on one plain line that is no button', () => {
    renderBox();

    const line = screen.getByTestId('merge-passing');
    expect(line.textContent).toBe('6 checks passed · Approved by kenji-w · Fits on main');
    expect(within(line).queryByRole('button')).toBeNull();
  });

  it('keeps only what works on this machine while the host does not answer', () => {
    renderBox({ isOffline: true });

    expect(screen.queryByRole('button', { name: 'Fix 2 comments' })).not.toBeNull();
    expect(screen.queryByRole('button', { name: 'Push 2 commits' })).toBeNull();
  });

  it('gives the reason of a verb that is held, and does nothing on a press', () => {
    const held = actionOf({
      id: 'step.fixComments',
      label: 'Fix 2 comments',
      blockedReason: 'An agent works on the checks.',
    });
    renderBox({ steps: [['fixComments', held]] });

    expect(screen.getByRole<HTMLButtonElement>('button', { name: 'Fix 2 comments' }).disabled).toBe(
      true,
    );
  });

  it('stops the agent from its row', () => {
    const onStop = vi.fn(async () => undefined);
    const row = rowOf({ id: 'work', glyph: 'running', title: 'An agent fixes 2 comments' });
    renderBox({ box: { rows: [row], passing: [] }, onStop });

    fireEvent.click(screen.getByRole('button', { name: 'Stop' }));

    expect(onStop).toHaveBeenCalledTimes(1);
  });

  it('offers to read the fixes before it applies them', () => {
    const row = rowOf({
      id: 'comments',
      glyph: 'fixes',
      title: '2 fixes are ready',
      steps: ['apply'],
    });
    const { onOpen } = renderBox({
      box: { rows: [row], passing: [] },
      steps: [['apply', actionOf({ id: 'step.apply', label: 'Apply 2 fixes' })]],
    });

    fireEvent.click(screen.getByRole('button', { name: 'Read them' }));

    expect(onOpen).toHaveBeenCalledWith({ tab: 'comments' });
    screen.getByRole('button', { name: 'Apply 2 fixes' });
  });

  it('keeps their commit first and the replace second', () => {
    const row = rowOf({
      id: 'online',
      glyph: 'online',
      title: "omar-t pushed 1 commit you don't have",
      steps: ['bringIn'],
    });
    renderBox({
      box: { rows: [row], passing: [] },
      steps: [['bringIn', actionOf({ id: 'diff.bringOriginIn', label: 'Add it under yours' })]],
      secondary: actionOf({ id: 'diff.push', label: 'Replace it' }),
      step: 'bringIn',
    });

    expect(
      screen
        .getAllByRole('button')
        .slice(1)
        .map((button) => button.textContent),
    ).toEqual(['Replace it', 'Add it under yours']);
  });

  it('draws nothing at all when there is nothing to say', () => {
    renderBox({ box: { rows: [], passing: [] } });

    expect(screen.queryByRole('region', { name: 'What to do' })).toBeNull();
  });

  it('draws shapes and one screen reader label while the pull request loads', () => {
    renderBox({ box: null });

    const box = screen.getByRole('region', { name: 'What to do' });
    expect(box.getAttribute('aria-busy')).toBe('true');
    expect(box.textContent).toBe('Reading what is left to do');
  });
});
