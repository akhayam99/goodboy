import type { LensKind } from '../../store';
import type { ShortcutId } from '../../shared/keyboard/registry';
import { SIMPLE_LENSES } from './lens-labels';
import { isProviderListLens } from '../../store/slices/navigation/isProviderListLens';
import type { ToolPaneDestination } from './panes/openToolPane';

type DestinationTarget =
  | { readonly lens: LensKind | null; readonly pane?: never }
  | { readonly lens?: never; readonly pane: ToolPaneDestination };

type DestinationName =
  | { readonly shortcut: ShortcutId; readonly label?: never }
  | { readonly shortcut?: never; readonly label: string };

export type LensDestination = DestinationTarget & DestinationName;

type LensTool = 'linear' | 'gitlab' | 'jira' | 'slack';

export type ConnectedLensTools = Readonly<Record<LensTool, boolean>>;

const DESTINATIONS = [
  { lens: null, shortcut: 'lens.overview' },
  { lens: 'workflows', shortcut: 'lens.workflows' },
  { pane: 'spawned', shortcut: 'session.spawned' },
  { lens: 'plans', shortcut: 'lens.plans' },
  { lens: 'review', shortcut: 'lens.review' },
  { lens: 'files', shortcut: 'lens.files' },
  { pane: 'explore', shortcut: 'lens.explore' },
  { lens: 'context', shortcut: 'lens.context' },
  { pane: 'scripts', shortcut: 'lens.scripts' },
  { lens: 'pr', shortcut: 'lens.pr' },
  { lens: 'linear', label: 'Linear' },
  { lens: 'gitlab_issues', label: 'GitLab issues' },
  { lens: 'jira_issues', label: 'Jira issues' },
  { lens: 'slack_threads', label: 'Slack threads' },
] satisfies ReadonlyArray<LensDestination>;

const TOOL_OF_LENS: Partial<Record<LensKind, LensTool>> = {
  linear: 'linear',
  gitlab_issues: 'gitlab',
  jira_issues: 'jira',
  slack_threads: 'slack',
};

type Params = {
  readonly isBranchless: boolean;
  readonly isArchived?: boolean;
  readonly connectedTools: ConnectedLensTools;
};

type DestinationParams = Params & {
  readonly destination: LensDestination;
};

const isReachable = ({
  destination,
  isBranchless,
  isArchived = false,
  connectedTools,
}: DestinationParams): boolean => {
  if (destination.pane !== undefined) {
    return destination.pane !== 'scripts' || !isBranchless;
  }
  const lens = destination.lens ?? null;
  if (lens === null) {
    return true;
  }
  if (isArchived && isProviderListLens({ lens })) {
    return false;
  }
  if (isBranchless && !SIMPLE_LENSES.has(lens)) {
    return false;
  }
  const tool = TOOL_OF_LENS[lens];
  return tool === undefined || connectedTools[tool];
};

export const lensDestinations = ({
  isBranchless,
  isArchived = false,
  connectedTools,
}: Params): ReadonlyArray<LensDestination> =>
  DESTINATIONS.filter((destination) =>
    isReachable({ destination, isBranchless, isArchived, connectedTools }),
  );
