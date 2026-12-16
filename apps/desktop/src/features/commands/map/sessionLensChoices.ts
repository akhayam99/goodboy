import type { LensKind } from '../../../store/slices/session-view/types';
import type { ToolPaneDestination } from '../../session/panes/openToolPane';

export type LensChoice = {
  readonly choice: string;
  readonly label: string;
  readonly lens: LensKind | null;
  readonly pane: ToolPaneDestination | null;
  readonly hasNoKey: boolean;
};

export const LENS_CHOICES: ReadonlyArray<LensChoice> = [
  { choice: 'overview', label: 'the overview', lens: null, pane: null, hasNoKey: false },
  { choice: 'runs', label: 'the runs', lens: 'workflows', pane: null, hasNoKey: false },
  {
    choice: 'running',
    label: 'the running work',
    lens: null,
    pane: 'spawned',
    hasNoKey: false,
  },
  { choice: 'artifacts', label: 'the plans', lens: 'plans', pane: null, hasNoKey: false },
  { choice: 'context', label: 'the context', lens: 'context', pane: null, hasNoKey: false },
  { choice: 'changes', label: 'the changes', lens: 'files', pane: null, hasNoKey: false },
  { choice: 'explore', label: 'all the files', lens: 'files', pane: 'explore', hasNoKey: false },
  { choice: 'review', label: 'the review', lens: 'review', pane: null, hasNoKey: false },
  {
    choice: 'pullRequest',
    label: 'the pull request',
    lens: 'pr',
    pane: null,
    hasNoKey: false,
  },
  { choice: 'activity', label: 'the activity', lens: 'activity', pane: null, hasNoKey: true },
];
