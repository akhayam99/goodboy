import type { AnyVoiceCommand } from '../voiceCommand';
import { portActionCommand } from './portActionCommand';
import { PORT_EDIT_DESCRIPTION } from './portEditDescription';
import { PORT_FORCE_STOP } from './portForceStop';
import { portHolderKeyOf } from './portHolderKeyOf';
import { PORT_SHOW_COMMAND } from './portShowCommand';
import { PORT_STOP_ALL } from './portStopAll';
import { withSeenGuard } from './withSeenGuard';

const PORT_STOP = withSeenGuard({
  command: portActionCommand({
    actionId: 'port.stop',
    verb: 'Stop',
    effect: 'write',
    risk: 'confirm',
    undo: 'none',
    phrases: {
      it: ['ferma la porta 3000', 'spegni il server sulla 3000'],
      en: ['stop port 3000', 'stop the server on port 3000'],
      es: ['detén el puerto 3000'],
      fr: ['arrête le port 3000'],
      de: ['stoppe Port 3000'],
    },
  }),
  seenOf: ({ args, state }) => portHolderKeyOf({ state, port: args['port'] }),
  changed: 'Another process holds that port now. Ask again.',
});

export const PORT_COMMANDS: ReadonlyArray<AnyVoiceCommand> = [
  PORT_STOP,
  PORT_FORCE_STOP,
  PORT_STOP_ALL,
  PORT_EDIT_DESCRIPTION,
  PORT_SHOW_COMMAND,
  portActionCommand({
    actionId: 'port.openInBrowser',
    verb: 'Open in the browser',
    effect: 'navigate',
    undo: 'none',
    phrases: {
      it: ['apri la 3000 nel browser', 'apri localhost 3000'],
      en: ['open port 3000 in the browser', 'open localhost 3000'],
      es: ['abre el puerto 3000 en el navegador'],
      fr: ['ouvre le port 3000 dans le navigateur'],
      de: ['öffne Port 3000 im Browser'],
    },
  }),
  portActionCommand({
    actionId: 'port.reveal',
    verb: 'Show the folder of',
    effect: 'navigate',
    undo: 'none',
    phrases: {
      it: ['mostra la cartella della porta 3000'],
      en: ['show the folder of port 3000'],
      es: ['muestra la carpeta del puerto 3000'],
      fr: ['montre le dossier du port 3000'],
      de: ['zeige den Ordner von Port 3000'],
    },
  }),
  portActionCommand({
    actionId: 'port.goToSession',
    verb: 'Open the session of',
    effect: 'navigate',
    undo: 'none',
    phrases: {
      it: ['vai alla sessione della porta 3000'],
      en: ['go to the session of port 3000'],
      es: ['ve a la sesión del puerto 3000'],
      fr: ['va à la session du port 3000'],
      de: ['gehe zur Sitzung von Port 3000'],
    },
  }),
  portActionCommand({
    actionId: 'port.pin',
    verb: 'Pin',
    effect: 'write',
    undo: { inverse: 'port.unpin' },
    restoredText: 'Port unpinned again',
    inverseArgs: ({ args }) => ({ port: args.port }),
    phrases: {
      it: ['fissa la porta 3000', 'tieni la 3000 in alto'],
      en: ['pin port 3000', 'keep port 3000 on top'],
      es: ['fija el puerto 3000'],
      fr: ['épingle le port 3000'],
      de: ['hefte Port 3000 an'],
    },
  }),
  portActionCommand({
    actionId: 'port.unpin',
    verb: 'Unpin',
    effect: 'write',
    undo: 'toast',
    restoredText: 'Port pinned again',
    phrases: {
      it: ['togli la porta 3000 dai fissati'],
      en: ['unpin port 3000'],
      es: ['desfija el puerto 3000'],
      fr: ['désépingle le port 3000'],
      de: ['löse Port 3000'],
    },
  }),
  portActionCommand({
    actionId: 'port.hide',
    verb: 'Hide',
    effect: 'write',
    undo: 'toast',
    restoredText: 'Port shown again',
    phrases: {
      it: ['nascondi la porta 3000'],
      en: ['hide port 3000'],
      es: ['oculta el puerto 3000'],
      fr: ['masque le port 3000'],
      de: ['blende Port 3000 aus'],
    },
  }),
];
