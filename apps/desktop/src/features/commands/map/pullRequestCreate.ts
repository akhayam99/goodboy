import { PULL_REQUEST_KIND } from '../../actions/kinds/pullRequest';
import type { AnyVoiceCommand } from '../voiceCommand';
import { commandFromAction } from '../wrap/commandFromAction';
import type { SessionArg } from './sessionArg';
import { sessionLabelOf } from './sessionLabelOf';

export const PULL_REQUEST_CREATE: AnyVoiceCommand = commandFromAction<SessionArg>({
  actions: PULL_REQUEST_KIND.actions,
  actionId: 'pullRequest.create',
  area: 'pullRequests',
  page: 'anywhere',
  args: { session: { kind: 'session' } },
  effect: 'navigate',
  undo: 'none',
  phrases: {
    it: ['prepara la pull request', 'apri il form della pull request'],
    en: ['prepare the pull request', 'open the pull request form'],
    es: ['prepara la pull request'],
    fr: ['prépare la pull request'],
    de: ['bereite den pull request vor'],
  },
  target: ({ args }) => ({
    kind: 'pullRequest',
    sessionId: args.session,
    mountId: null,
    prNumber: null,
  }),
  describe: ({ args, state }) =>
    `Prepare a pull request for ${sessionLabelOf({ state, sessionId: args.session })}`,
  touched: ({ args }) => [{ kind: 'session', id: args.session }],
});
