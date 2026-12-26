import { agentDisplayName } from '../../../../shared/utils/agentDisplayName';
import type {
  TimelineAgentEntry,
  TimelineArtifactEntry,
  TimelineLearningEntry,
  TimelinePlanEntry,
} from '../buildTimelineGroups';
import { ARTIFACT_KIND_MARKER_LABEL } from '../../../artifacts/artifactPresentation';
import type { SpineEvent, SpineTone } from '../sessionSpineTypes';
import type { SpineContext } from './spineContext';
import { spineEventOf } from './spineEventOf';

export type SpineChildState = Readonly<{
  word: string;
  tone: SpineTone;
}>;

export type SpineChildParams = {
  readonly entry: TimelineAgentEntry;
};

type OutputEntry = TimelinePlanEntry | TimelineArtifactEntry | TimelineLearningEntry;

type Params = {
  readonly runId: string;
  readonly entry: TimelineAgentEntry;
  readonly outputs: ReadonlyArray<OutputEntry>;
  readonly childStateOf: (params: SpineChildParams) => SpineChildState;
  readonly context: SpineContext;
};

type ChildParams = {
  readonly runId: string;
  readonly entry: TimelineAgentEntry;
  readonly childStateOf: Params['childStateOf'];
  readonly context: SpineContext;
};

type OutputParams = {
  readonly runId: string;
  readonly output: OutputEntry;
};

const childEventsOf = ({
  runId,
  entry,
  childStateOf,
  context,
}: ChildParams): ReadonlyArray<SpineEvent> =>
  entry.children.flatMap((child): ReadonlyArray<SpineEvent> => {
    const state = childStateOf({ entry: child });
    const at = child.agent.lastFinishedAt ?? child.agent.startedAt ?? child.at;
    const mountId = context.mountIdByAgentId.get(child.agent.id);
    return [
      spineEventOf({
        id: `${runId}:child:${child.agent.id}`,
        atMs: at === null ? 0 : Date.parse(at),
        tone: state.tone,
        parts: [
          {
            kind: 'agent',
            label: agentDisplayName({ name: child.agent.name, kind: child.agentKind }),
            role: child.agentKind,
            agentId: child.agent.id,
            isSubject: true,
          },
          { kind: 'text', text: ` ${state.word.toLowerCase()}` },
        ],
        mountIds: mountId === undefined ? [] : [mountId],
        open: { kind: 'agent', agentId: child.agent.id, label: 'Open agent' },
        openLabel: 'Open agent',
      }),
      ...childEventsOf({ runId, entry: child, childStateOf, context }),
    ];
  });

const outputEventOf = ({ runId, output }: OutputParams): SpineEvent => {
  if (output.kind === 'learning') {
    return spineEventOf({
      id: `${runId}:${output.id}`,
      atMs: Date.parse(output.at),
      parts: [{ kind: 'text', text: `Explained: ${output.item.title}` }],
      open: { kind: 'entry', entry: output },
      openLabel: 'Open in Context',
      result: 'learning',
    });
  }
  const kind = output.kind === 'plan' ? 'plan' : output.artifact.kind;
  const title = output.kind === 'plan' ? output.plan.title : output.artifact.title;
  return spineEventOf({
    id: `${runId}:${output.id}`,
    atMs: Date.parse(output.at),
    tone: 'ok',
    parts: [{ kind: 'text', text: `${ARTIFACT_KIND_MARKER_LABEL[kind]} created: ${title}` }],
    open: { kind: 'entry', entry: output },
    openLabel: `Open ${ARTIFACT_KIND_MARKER_LABEL[kind].toLowerCase()}`,
    result: kind,
  });
};

export const agentLaneOf = ({
  runId,
  entry,
  outputs,
  childStateOf,
  context,
}: Params): ReadonlyArray<SpineEvent> => [
  ...childEventsOf({ runId, entry, childStateOf, context }),
  ...outputs.map((output) => outputEventOf({ runId, output })),
];
