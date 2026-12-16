import { sampledBirthIdOf } from '../../../store/slices/monitoring/sampledBirthIdOf';
import { portTargetFromStore } from '../../monitoring/portTargetFromStore';
import type { AnyVoiceCommand } from '../voiceCommand';
import { commandFromStoreWrite } from '../wrap/commandFromStoreWrite';
import type { PortArg } from './portActionCommand';
import { portHolderKeyOf } from './portHolderKeyOf';
import { portLabelOf } from './portLabelOf';
import { withSeenGuard } from './withSeenGuard';

const NOTHING = 'Nothing runs on that port now.';

const base: AnyVoiceCommand = commandFromStoreWrite<PortArg>({
  command: {
    id: 'port.forceStop',
    area: 'ports',
    page: 'anywhere',
    args: { port: { kind: 'port' } },
    effect: 'write',
    risk: 'confirm',
    undo: 'none',
    verb: 'Force stop',
    phrases: {
      it: ['forza lo stop della porta 3000', 'uccidi il processo sulla 3000'],
      en: ['force stop port 3000', 'kill what runs on port 3000'],
      es: ['fuerza la parada del puerto 3000'],
      fr: ['force l’arrêt du port 3000'],
      de: ['erzwinge den Stopp von Port 3000'],
    },
    pre: ({ args, state }) =>
      portTargetFromStore({ state, port: args.port })?.facts.holder?.pid == null
        ? { reason: NOTHING }
        : null,
    describe: ({ args, state }) =>
      `Force stop ${portLabelOf({ state, port: args.port })}, without letting it save or clean up`,
    run: async ({ args, env }) => {
      const state = env.getState();
      const pid = portTargetFromStore({ state, port: args.port })?.facts.holder?.pid ?? null;
      if (pid === null) {
        return { isOk: false, reason: NOTHING };
      }
      const result = await state.stopProcess({
        pid,
        isForced: true,
        birthId: sampledBirthIdOf({ snapshot: state.monitorSnapshot, pid }),
      });
      if (result === null || result.outcome !== 'stopped') {
        return { isOk: false, reason: result?.reason ?? 'The process kept running.' };
      }
      return { isOk: true, touched: [] };
    },
  },
});

export const PORT_FORCE_STOP: AnyVoiceCommand = withSeenGuard({
  command: base,
  seenOf: ({ args, state }) => portHolderKeyOf({ state, port: args['port'] }),
  changed: 'Another process holds that port now. Ask again.',
});
