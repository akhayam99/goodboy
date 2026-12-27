import type { AgentId, OpenQuestion } from '@goodboy/types';
import { agentDisplayName } from '../../../../shared/utils/agentDisplayName';
import { questionParts } from '../../../context/questionParts';
import { AGENT_KIND_META } from '../../agent-kind';
import type {
  TimelineAgentEntry,
  TimelineArtifactEntry,
  TimelineLearningEntry,
  TimelinePlanEntry,
} from '../buildTimelineGroups';
import type { SpineEvent, SpineRun, SpineRunKind } from '../sessionSpineTypes';
import { agentLaneOf, type SpineChildParams, type SpineChildState } from './agentLaneOf';
import { finishesOf } from './finishesOf';
import { runOf } from './runOf';
import type { SpineContext } from './spineContext';
import type { SpineRunState } from './spineStateOfRow';

type Params = {
  readonly entry: TimelineAgentEntry;
  readonly runKind: SpineRunKind;
  readonly runState: SpineRunState;
  readonly title: string | null;
  readonly questionByAgentId: ReadonlyMap<AgentId, OpenQuestion>;
  readonly outputs: ReadonlyArray<
    TimelinePlanEntry | TimelineArtifactEntry | TimelineLearningEntry
  >;
  readonly extraEvents: ReadonlyArray<SpineEvent>;
  readonly childStateOf: (params: SpineChildParams) => SpineChildState;
  readonly isUnread: boolean;
  readonly context: SpineContext;
};

type IdsParams = {
  readonly entry: TimelineAgentEntry;
};

const agentIdsOf = ({ entry }: IdsParams): ReadonlyArray<AgentId> => [
  entry.agent.id,
  ...entry.children.flatMap((child) => agentIdsOf({ entry: child })),
];

export const plainRunOf = ({
  entry,
  runKind,
  runState,
  title,
  questionByAgentId,
  outputs,
  extraEvents,
  childStateOf,
  isUnread,
  context,
}: Params): SpineRun => {
  const agentIds = agentIdsOf({ entry });
  const asked =
    runState.state === 'needsYou'
      ? agentIds.flatMap((id) => questionByAgentId.get(id) ?? [])[0]
      : undefined;
  const lane = agentLaneOf({ runId: entry.id, entry, outputs, childStateOf, context });
  return runOf({
    runId: entry.id,
    runKind,
    entry,
    runState,
    question: asked === undefined ? null : questionParts({ text: asked.text }).title,
    title: title ?? agentDisplayName({ name: entry.agent.name, kind: entry.agentKind }),
    meta: [AGENT_KIND_META[entry.agentKind].noun],
    events: [...lane, ...extraEvents],
    agentIds,
    finishes: finishesOf({ agentIds, context }),
    mountIds: [...new Set(agentIds.flatMap((id) => context.mountIdByAgentId.get(id) ?? []))],
    isUnread,
  });
};
