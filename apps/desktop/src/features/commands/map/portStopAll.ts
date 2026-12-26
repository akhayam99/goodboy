import { stopProcessesLabelOf } from '../../actions/stopProcessesLabelOf';
import { PORT_KIND } from '../../actions/kinds/port';
import type { AnyVoiceCommand } from '../voiceCommand';
import { commandFromAction } from '../wrap/commandFromAction';
import type { SessionArg } from './sessionArg';
import { sessionLabelOf } from './sessionLabelOf';
import { portGroupTargetOf } from './portGroupTargetOf';
import { withSeenGuard } from './withSeenGuard';
import { brandId, type SessionId } from '@goodboy/types';

const base: AnyVoiceCommand = commandFromAction<SessionArg>({
  actions: PORT_KIND.actions,
  actionId: 'port.stopAll',
  area: 'ports',
  page: 'anywhere',
  args: { session: { kind: 'session', isScreenDefault: true } },
  effect: 'write',
  risk: 'confirm',
  undo: 'none',
  phrases: {
    it: ['ferma tutti i processi di questa sessione', 'spegni tutto quello che gira qui'],
    en: ['stop every process of this session', 'stop everything running here'],
    es: ['detén todos los procesos de esta sesión'],
    fr: ['arrête tous les processus de cette session'],
    de: ['stoppe alle Prozesse dieser Sitzung'],
  },
  target: ({ args, state }) => portGroupTargetOf({ state, sessionId: args.session }),
  describe: ({ args, state }) => {
    const count =
      portGroupTargetOf({ state, sessionId: args.session }).facts.group?.members.length ?? 0;
    return `${stopProcessesLabelOf({ count })} of ${sessionLabelOf({ state, sessionId: args.session })}`;
  },
  touched: ({ args }) => [{ kind: 'session', id: args.session }],
});

export const PORT_STOP_ALL: AnyVoiceCommand = withSeenGuard({
  command: base,
  seenOf: ({ args, state }) => {
    const session = args['session'];
    if (typeof session !== 'string') {
      return null;
    }
    const members =
      portGroupTargetOf({ state, sessionId: brandId<SessionId>({ value: session }) }).facts.group
        ?.members ?? [];
    return members
      .map((member) => member.pid)
      .sort((left, right) => left - right)
      .join(',');
  },
  changed: 'The processes of that session changed. Ask again.',
});
