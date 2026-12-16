import { agentDisplayName } from '../../../../shared/utils/agentDisplayName';
import { AGENT_KIND_META } from '../../agent-kind';
import type {
  TimelineAgentEntry,
  TimelineArtifactEntry,
  TimelineLearningEntry,
  TimelinePlanEntry,
  TimelineQuestionEntry,
} from '../buildTimelineGroups';
import type { SpineEvent, SpineRun, SpineRunKind } from '../sessionSpineTypes';
import { agentLaneOf, type SpineChildParams, type SpineChildState } from './agentLaneOf';
import { laneQuestionsOf } from './laneQuestionsOf';
import { runOf } from './runOf';
import type { SpineContext } from './spineContext';
import type { SpineRunState } from './spineStateOfRow';

type Params = {
  readonly entry: TimelineAgentEntry;
  readonly runKind: SpineRunKind;
  readonly runState: SpineRunState;
  readonly title: string | null;
  readonly outputs: ReadonlyArray<
    TimelinePlanEntry | TimelineArtifactEntry | TimelineLearningEntry
  >;
  readonly questions: ReadonlyArray<TimelineQuestionEntry>;
  readonly extraEvents: ReadonlyArray<SpineEvent>;
  readonly childStateOf: (params: SpineChildParams) => SpineChildState;
  readonly isUnread: boolean;
  readonly context: SpineContext;
};

type IdsParams = {
  readonly entry: TimelineAgentEntry;
};

const agentIdsOf = ({ entry }: IdsParams): ReadonlyArray<string> => [
  entry.agent.id,
  ...entry.children.flatMap((child) => agentIdsOf({ entry: child })),
];

export const plainRunOf = ({
  entry,
  runKind,
  runState,
  title,
  outputs,
  questions,
  extraEvents,
  childStateOf,
  isUnread,
  context,
}: Params): SpineRun => {
  const agentIds = agentIdsOf({ entry });
  const lane = agentLaneOf({ runId: entry.id, entry, outputs, childStateOf, context });
  return runOf({
    runId: entry.id,
    runKind,
    entry,
    runState,
    title: title ?? agentDisplayName({ name: entry.agent.name, kind: entry.agentKind }),
    meta: [AGENT_KIND_META[entry.agentKind].noun],
    events: laneQuestionsOf({
      runId: entry.id,
      questions,
      events: [...lane, ...extraEvents],
      context,
    }),
    agentIds,
    mountIds: [...new Set(agentIds.flatMap((id) => context.mountIdByAgentId.get(id) ?? []))],
    isUnread,
  });
};
