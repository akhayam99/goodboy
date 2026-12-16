import type { SessionId } from '@goodboy/types';
import { sessionById } from '../../../store/slices/sessions/sessionIndex';
import { SESSION_KIND } from '../../actions/kinds/session';
import type { AnyVoiceCommand } from '../voiceCommand';
import { commandFromAction } from '../wrap/commandFromAction';

type ArchiveArgs = {
  readonly sessionId: SessionId;
};

export const SESSION_ARCHIVE: AnyVoiceCommand = commandFromAction<ArchiveArgs>({
  actions: SESSION_KIND.actions,
  actionId: 'session.archive',
  area: 'sessions',
  page: 'anywhere',
  args: { sessionId: { kind: 'session' } },
  effect: 'write',
  undo: 'toast',
  restoredText: 'Session restored',
  target: ({ args }) => ({ kind: 'session', sessionId: args.sessionId }),
  describe: ({ args, state }) => {
    const goal = sessionById(state.sessions, args.sessionId)?.goal;
    return goal === undefined ? 'Archive a session' : `Archive session ${goal}`;
  },
  touched: ({ args }) => [{ kind: 'session', id: args.sessionId }],
});
