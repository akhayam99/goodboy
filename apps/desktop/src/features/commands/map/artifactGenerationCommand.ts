import { brandId, type SessionId } from '@goodboy/types';
import { ARTIFACT_KIND } from '../../actions/kinds/artifact';
import type { ArtifactGeneration } from '../../artifacts/artifactCollection';
import type { AppStore } from '../../../store/store';
import type { CommandPhrases } from '../commandPhrases';
import type { CommandRisk } from '../commandRisk';
import type { AnyVoiceCommand } from '../voiceCommand';
import { commandFromAction } from '../wrap/commandFromAction';
import { artifactGenerationsOf } from './artifactGenerationsOf';
import { SEEN_CHANGED } from './seenChanged';
import type { SessionArg } from './sessionArg';
import { sessionLabelOf } from './sessionLabelOf';
import { withSeenGuard } from './withSeenGuard';

type PickParams = {
  readonly generation: ArtifactGeneration;
};

type PickedParams = {
  readonly args: SessionArg;
  readonly state: AppStore;
};

type Params = {
  readonly actionId: 'artifact.stop' | 'artifact.retry';
  readonly verb: string;
  readonly risk: CommandRisk;
  readonly isPicked: (params: PickParams) => boolean;
  readonly phrases: CommandPhrases;
};

export const artifactGenerationCommand = ({
  actionId,
  verb,
  risk,
  isPicked,
  phrases,
}: Params): AnyVoiceCommand => {
  const pickedOf = ({ args, state }: PickedParams): ArtifactGeneration | null => {
    const found = artifactGenerationsOf({ state, sessionId: args.session }).filter((generation) =>
      isPicked({ generation }),
    );
    return found.length === 1 ? (found[0] ?? null) : null;
  };
  const base = commandFromAction<SessionArg>({
    actions: ARTIFACT_KIND.actions,
    actionId,
    area: 'documents',
    page: 'anywhere',
    args: { session: { kind: 'session', isScreenDefault: true } },
    effect: 'write',
    risk,
    undo: 'none',
    phrases,
    target: ({ args, state }) => {
      const generation = pickedOf({ args, state });
      return generation === null
        ? null
        : {
            kind: 'artifact',
            sessionId: args.session,
            subject: { kind: 'generation', generation },
          };
    },
    describe: ({ args, state }) => {
      const generation = pickedOf({ args, state });
      return generation === null
        ? `${verb} the document being written in ${sessionLabelOf({ state, sessionId: args.session })}`
        : `${verb} "${generation.title}"`;
    },
    touched: ({ args }) => [{ kind: 'session', id: args.session }],
  });
  return withSeenGuard({
    command: base,
    seenOf: ({ args, state }) => {
      const session = args['session'];
      return typeof session === 'string'
        ? (pickedOf({ args: { session: brandId<SessionId>({ value: session }) }, state })
            ?.agentId ?? null)
        : null;
    },
    changed: SEEN_CHANGED,
  });
};
