import type { AnyVoiceCommand } from '../voiceCommand';
import { commandFromStoreWrite } from '../wrap/commandFromStoreWrite';

type EditArgs = {
  readonly port: number;
  readonly text: string;
};

const NOT_PINNED = 'Pin that port first.';

export const PORT_EDIT_DESCRIPTION: AnyVoiceCommand = commandFromStoreWrite<EditArgs>({
  command: {
    id: 'port.editDescription',
    area: 'ports',
    page: 'anywhere',
    args: { port: { kind: 'port' }, text: { kind: 'text' } },
    effect: 'write',
    risk: 'reversible',
    undo: { inverse: 'port.editDescription' },
    restoredText: 'Port description restored',
    phrases: {
      it: ['descrivi la porta 3000 come server api', 'cambia la descrizione della 3000'],
      en: ['describe port 3000 as api server', 'change the description of port 3000'],
      es: ['describe el puerto 3000 como servidor api'],
      fr: ['décris le port 3000 comme serveur api'],
      de: ['beschreibe Port 3000 als API-Server'],
    },
    pre: ({ args, state }) =>
      state.monitorPinned.some((pin) => pin.port === args.port) ? null : { reason: NOT_PINNED },
    describe: ({ args }) => `Describe port ${args.port} as ${args.text.trim()}`,
    run: async ({ args, env }) => {
      const before = env.getState().monitorPinned.find((pin) => pin.port === args.port);
      if (before === undefined) {
        return { isOk: false, reason: NOT_PINNED };
      }
      const isWritten = await env.getState().pinPort({ port: args.port, description: args.text });
      if (!isWritten) {
        return { isOk: false, reason: 'The description stayed as it was.' };
      }
      return {
        isOk: true,
        touched: [],
        inverse: { args: { port: args.port, text: before.description } },
      };
    },
  },
});
