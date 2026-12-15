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
  target: ({ args }) => ({ kind: 'session', sessionId: args.sessionId }),
  describe: ({ args, state }) =>
    `Archive session ${sessionById(state.sessions, args.sessionId)?.goal ?? args.sessionId}`,
  touched: ({ args }) => [{ kind: 'session', id: args.sessionId }],
});
