import { brandId, type Session, type WorkspaceId } from '@goodboy/types';
import { DONE_LANE_KIND } from '../../actions/kinds/doneLane';
import type { AppStore } from '../../../store/store';
import type { CommandPhrases } from '../commandPhrases';
import type { AnyVoiceCommand } from '../voiceCommand';
import { commandFromAction } from '../wrap/commandFromAction';
import { doneSessionIdsOf } from './doneSessionIdsOf';
import { withSeenGuard } from './withSeenGuard';
import { workspaceLabelOf } from './workspaceLabelOf';

type WorkspaceArg = {
  readonly workspace: WorkspaceId;
};

type Params = {
  readonly actionId: 'doneLane.archiveAll' | 'doneLane.archiveOlder';
  readonly what: string;
  readonly phrases: CommandPhrases;
};

type PickedParams = {
  readonly state: AppStore;
  readonly workspaceId: WorkspaceId;
  readonly isOlder: boolean;
};

const pickedSessionsOf = ({
  state,
  workspaceId,
  isOlder,
}: PickedParams): ReadonlyArray<Session> => {
  const facts = DONE_LANE_KIND.facts({
    state,
    target: { kind: 'doneLane', sessionIds: doneSessionIdsOf({ state, workspaceId }) },
  });
  if (facts === null) {
    return [];
  }
  return isOlder ? facts.olderSessions : facts.allSessions;
};

export const doneLaneCommand = ({ actionId, what, phrases }: Params): AnyVoiceCommand => {
  const isOlder = actionId === 'doneLane.archiveOlder';
  const base = commandFromAction<WorkspaceArg>({
    actions: DONE_LANE_KIND.actions,
    actionId,
    area: 'board',
    page: 'anywhere',
    args: { workspace: { kind: 'workspace' } },
    effect: 'write',
    risk: 'confirm',
    undo: 'toast',
    restoredText: 'Sessions restored',
    phrases,
    target: ({ args, state }) => ({
      kind: 'doneLane',
      sessionIds: doneSessionIdsOf({ state, workspaceId: args.workspace }),
    }),
    describe: ({ args, state }) => {
      const count = pickedSessionsOf({ state, workspaceId: args.workspace, isOlder }).length;
      return `Archive ${what} ${count} done ${count === 1 ? 'session' : 'sessions'} in ${workspaceLabelOf({ state, workspaceId: args.workspace })}`;
    },
    touched: ({ args }) => [{ kind: 'workspace', id: args.workspace }],
    unchanged: 'Nothing was archived. The sessions stay in Done.',
  });
  return withSeenGuard({
    command: base,
    seenOf: ({ args, state }) => {
      const workspace = args['workspace'];
      if (typeof workspace !== 'string') {
        return null;
      }
      const workspaceId = brandId<WorkspaceId>({ value: workspace });
      return pickedSessionsOf({ state, workspaceId, isOlder })
        .map((session) => session.id)
        .sort()
        .join(',');
    },
    changed: 'The done lane changed since you asked. Ask again.',
  });
};
