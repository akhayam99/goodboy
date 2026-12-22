import type { FastEntry } from '../fastTypes';

export const WORK_OBJECT_PATTERNS: ReadonlyArray<FastEntry> = [
  {
    commandId: 'captureLine.edit',
    phrases: {
      it: ['cambia il promemoria in {text}'],
      en: ['change the reminder to {text}'],
    },
  },
  {
    commandId: 'suggestion.run',
    fixed: { move: 'failing checks' },
    phrases: {
      it: ['sistema i check che falliscono'],
      en: ['fix the failing checks'],
    },
  },
  {
    commandId: 'suggestion.run',
    fixed: { move: 'rerun' },
    phrases: {
      it: ['rilancia i check'],
      en: ['rerun the checks'],
    },
  },
  {
    commandId: 'chat.pin',
    phrases: {
      it: ['fissa la chat {chat}'],
      en: ['pin the {chat} chat'],
    },
  },
  {
    commandId: 'chat.archive',
    phrases: {
      it: ['archivia la chat {chat}'],
      en: ['archive the {chat} chat'],
    },
  },
  {
    commandId: 'port.stop',
    phrases: {
      it: ['ferma la porta {port}', 'spegni la porta {port}'],
      en: ['stop port {port}', 'stop the server on port {port}'],
    },
  },
  {
    commandId: 'port.openInBrowser',
    phrases: {
      it: ['apri la porta {port} nel browser'],
      en: ['open port {port} in the browser'],
    },
  },
  {
    commandId: 'terminal.showTab',
    phrases: {
      it: ['mostra il terminale {tab}', 'vai al terminale {tab}'],
      en: ['show the {tab} terminal', 'go to the {tab} terminal'],
    },
  },
  {
    commandId: 'artifact.open',
    phrases: {
      it: ['apri il documento {artifact}', 'apri il report {artifact}'],
      en: ['open the {artifact} document', 'open the {artifact} report'],
    },
  },
  {
    commandId: 'artifact.delete',
    phrases: {
      it: ['cancella il documento {artifact}'],
      en: ['delete the {artifact} document'],
    },
  },
  {
    commandId: 'mount.push',
    phrases: {
      it: ['fai push del branch {mount}'],
      en: ['push the {mount} branch'],
    },
  },
];
