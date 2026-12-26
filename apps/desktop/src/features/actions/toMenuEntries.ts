import { formatError, type MenuEntry, type MenuItemEntry } from '@goodboy/ui';
import { shortcutGlyphs } from '../../shared/keyboard/registry';
import { ANOTHER_ACTION_RUNNING } from './anotherActionRunning';
import { busyWordOf } from './busyWordOf';
import type { PendingRun } from './hooks/usePendingRun';
import type { ActionEnv, ActionGroup, ActionPreviewParams, ResolvedAction } from './types';

type Params = {
  readonly actions: ReadonlyArray<ResolvedAction>;
  readonly env: ActionEnv;
  readonly run: (params: {
    readonly actionId: string;
    readonly choice?: string | null;
  }) => Promise<void>;
  readonly onPreview?: (params: ActionPreviewParams) => void;
  readonly pool?: ReadonlyArray<ResolvedAction>;
  readonly busy?: PendingRun | null;
};

type ItemParams = Params & {
  readonly action: ResolvedAction;
};

type ActionParams = {
  readonly action: ResolvedAction;
};

const END_GROUPS: ReadonlySet<ActionGroup> = new Set<ActionGroup>(['stop', 'danger']);

const isInMenus = ({ action }: ActionParams): boolean => action.placement !== 'palette';

const guarded = async ({
  env,
  task,
}: {
  readonly env: ActionEnv;
  readonly task: () => Promise<void>;
}): Promise<void> => {
  try {
    await task();
  } catch (error) {
    env.showToast({ kind: 'warning', title: "Couldn't finish that", message: formatError(error) });
  }
};

type RowWordParams = ActionParams & {
  readonly busy: PendingRun | null;
};

const rowWordOf = ({ action, busy }: RowWordParams): string => {
  if (busy?.actionId !== action.id) {
    return action.isBusy ? (action.pendingLabel ?? action.label) : action.label;
  }
  return busyWordOf({
    word: action.pendingLabel ?? busy.word ?? action.label,
    seconds: busy.seconds,
  }).label;
};

const blockedReasonOf = ({ action, busy }: RowWordParams): string | null => {
  if (action.blockedReason !== null) {
    return action.blockedReason;
  }
  const isClaimedByOther =
    busy !== null && busy.actionId !== action.id && action.pendingLabel !== null;
  return isClaimedByOther ? ANOTHER_ACTION_RUNNING : null;
};

const itemOf = ({
  action,
  actions,
  env,
  run,
  onPreview,
  busy = null,
}: ItemParams): MenuItemEntry => {
  const alt =
    action.confirm?.altActionId === undefined
      ? undefined
      : actions.find((candidate) => candidate.id === action.confirm?.altActionId);
  return {
    kind: 'item',
    key: action.id,
    label: rowWordOf({ action, busy }),
    isBusy: action.isBusy || busy?.actionId === action.id,
    ariaLabel: action.ariaLabel,
    icon: action.icon,
    iconClassName: action.iconClassName,
    hint: action.shortcut === null ? null : shortcutGlyphs(action.shortcut),
    description: action.description,
    blockedReason: blockedReasonOf({ action, busy }),
    isDestructive: action.confirm?.role === 'danger',
    choices: action.choices,
    ...(onPreview !== undefined &&
      action.preview !== null && {
        onActive: () => onPreview({ preview: action.preview }),
        onInactive: () => onPreview({ preview: null }),
      }),
    confirm:
      action.confirm === null
        ? null
        : {
            title: action.confirm.title,
            description: action.confirm.description,
            confirmLabel: action.confirm.confirmLabel,
            role: action.confirm.role,
            ...(action.confirm.notes !== undefined && { notes: action.confirm.notes }),
            ...(alt !== undefined && {
              alt: {
                label: action.confirm.altLabel ?? `${alt.label} instead`,
                onSelect: () => guarded({ env, task: () => run({ actionId: alt.id }) }),
              },
            }),
          },
    onSelect: (choice) =>
      action.confirm === null
        ? guarded({ env, task: () => run({ actionId: action.id, choice }) })
        : run({ actionId: action.id, choice }),
  };
};

export const toMenuEntries = ({
  actions: resolved,
  env,
  run,
  onPreview,
  pool = resolved,
  busy = null,
}: Params): ReadonlyArray<MenuEntry> => {
  const actions = resolved.filter((action) => isInMenus({ action }));
  const shared = { actions: pool, env, run, onPreview, busy };
  return actions.flatMap((action, index): ReadonlyArray<MenuEntry> => {
    const previous = actions[index - 1];
    const separator: ReadonlyArray<MenuEntry> =
      previous !== undefined && !END_GROUPS.has(previous.group) && END_GROUPS.has(action.group)
        ? [{ kind: 'separator', key: `separator-${action.id}` }]
        : [];
    return [...separator, itemOf({ ...shared, action })];
  });
};
