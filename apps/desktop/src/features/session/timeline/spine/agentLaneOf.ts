import { agentDisplayName } from '../../../../shared/utils/agentDisplayName';
import type { TimelineAgentEntry } from '../buildTimelineGroups';
import type { SpineEvent } from '../sessionSpineTypes';
import { outputEventOf, type OutputEntry } from './outputEventOf';
import type { SpineContext } from './spineContext';
import { spineEventOf } from './spineEventOf';

export type SpineChildState = Readonly<{
  word: string;
}>;

export type SpineChildParams = {
  readonly entry: TimelineAgentEntry;
};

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
        open: { kind: 'agent', agentId: child.agent.id },
        openLabel: 'Open agent',
      }),
      ...childEventsOf({ runId, entry: child, childStateOf, context }),
    ];
  });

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
