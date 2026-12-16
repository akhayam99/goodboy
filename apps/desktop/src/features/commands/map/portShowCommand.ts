import { answerOf } from '../answers/answerOf';
import { portItemsOf } from '../../monitoring/portItemsOf';
import type { AnyVoiceCommand } from '../voiceCommand';
import { askCommand } from './askCommand';
import type { PortArg } from './portActionCommand';
import { portLabelOf } from './portLabelOf';

export const PORT_SHOW_COMMAND: AnyVoiceCommand = askCommand<PortArg>({
  id: 'port.showCommand',
  args: { port: { kind: 'port' } },
  phrases: {
    it: ['che comando gira sulla 3000', 'mostra il comando della porta 3000'],
    en: ['what command runs on port 3000', 'show the command line of port 3000'],
    es: ['qué comando corre en el puerto 3000'],
    fr: ['quelle commande tourne sur le port 3000'],
    de: ['welcher Befehl läuft auf Port 3000'],
  },
  describe: ({ args, state }) => `Command line of ${portLabelOf({ state, port: args.port })}`,
  answer: ({ args, state, now }) => {
    const item = portItemsOf({ state }).find((candidate) =>
      candidate.ports.some((row) => row.port === args.port),
    );
    const line = item?.process?.argsMasked ?? '';
    if (item === undefined || line === '') {
      return answerOf({ headline: `Nothing I can read runs on port ${args.port}`, now });
    }
    return answerOf({
      headline: `${item.name} runs on port ${args.port}`,
      facts: [{ label: 'Command', value: line }],
      now,
    });
  },
});
