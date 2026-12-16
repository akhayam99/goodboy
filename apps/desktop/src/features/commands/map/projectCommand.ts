import type { ProjectId, SessionId } from '@goodboy/types';
import { PROJECT_KIND, type ProjectFacts } from '../../actions/kinds/project';
import { dispatchAfterNavigation } from '../../actions/dispatchAfterNavigation';
import { sessionPlace } from '../../../store/slices/navigation/place';
import type { AppStore } from '../../../store/store';
import type { CommandPhrases } from '../commandPhrases';
import type { AnyVoiceCommand } from '../voiceCommand';
import { commandFromStoreWrite } from '../wrap/commandFromStoreWrite';
import { sessionLabelOf } from './sessionLabelOf';

type ProjectArgs = {
  readonly session: SessionId;
  readonly project: ProjectId;
};

type EventParams = {
  readonly facts: ProjectFacts;
};

type ProjectEvent = {
  readonly name: string;
  readonly detail?: unknown;
};

type Params = {
  readonly id: 'project.detach';
  readonly verb: string;
  readonly phrases: CommandPhrases;
  readonly eventOf: (params: EventParams) => ProjectEvent;
};

type FactsParams = {
  readonly state: AppStore;
  readonly args: ProjectArgs;
};

const projectFactsOf = ({ state, args }: FactsParams): ProjectFacts | null =>
  PROJECT_KIND.facts({
    state,
    target: { kind: 'project', sessionId: args.session, projectId: args.project },
  });

type OfferedParams = FactsParams & {
  readonly id: string;
};

const isOffered = ({ state, args, id }: OfferedParams): boolean => {
  const facts = projectFactsOf({ state, args });
  const action = PROJECT_KIND.actions.find((candidate) => candidate.id === id);
  return facts !== null && action !== undefined && action.when({ facts });
};

const NOT_HERE = "That folder isn't in this session.";

export const projectCommand = ({ id, verb, phrases, eventOf }: Params): AnyVoiceCommand =>
  commandFromStoreWrite<ProjectArgs>({
    command: {
      id,
      area: 'sessions',
      page: 'anywhere',
      args: { session: { kind: 'session' }, project: { kind: 'project' } },
      effect: 'navigate',
      risk: 'act',
      undo: 'none',
      phrases,
      pre: ({ args, state }) => (isOffered({ state, args, id }) ? null : { reason: NOT_HERE }),
      describe: ({ args, state }) =>
        `${verb} ${projectFactsOf({ state, args })?.projectName ?? 'the folder'} in ${sessionLabelOf({ state, sessionId: args.session })}`,
      run: async ({ args, env }) => {
        const state = env.getState();
        const facts = projectFactsOf({ state, args });
        if (facts === null || !isOffered({ state, args, id })) {
          return { isOk: false, reason: NOT_HERE };
        }
        state.navigate({ to: sessionPlace({ sessionId: args.session }) });
        dispatchAfterNavigation(eventOf({ facts }));
        return {
          isOk: true,
          touched: [
            { kind: 'session', id: args.session },
            { kind: 'project', id: args.project },
          ],
        };
      },
    },
  });
