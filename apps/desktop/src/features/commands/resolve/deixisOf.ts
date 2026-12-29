import { STOP_WORDS } from './stopWords';
import { wordsOf } from './wordsOf';

type Params = {
  readonly spoken: string;
};

export type Deixis = 'screen' | 'outcome';

const SCREEN_WORDS: ReadonlySet<string> = new Set([
  'this',
  'current',
  'here',
  'questa',
  'questo',
  'quest',
  'qui',
  'attuale',
  'corrente',
  'esta',
  'este',
  'aqui',
  'actual',
  'ici',
  'cette',
  'ce',
  'actuel',
  'actuelle',
  'diese',
  'dieser',
  'dieses',
  'hier',
  'aktuelle',
  'aktuellen',
]);

const OUTCOME_WORDS: ReadonlySet<string> = new Set([
  'that',
  'it',
  'quella',
  'quello',
  'quel',
  'quell',
  'esa',
  'ese',
  'eso',
  'cela',
  'ca',
  'es',
  'its',
  'his',
  'her',
  'their',
  'sua',
  'suo',
  'sue',
  'suoi',
  'loro',
  'sus',
  'son',
  'sa',
  'ses',
  'leur',
  'leurs',
  'sein',
  'seine',
  'seinen',
  'ihr',
  'ihre',
  'ihren',
]);

const KIND_NOUNS: ReadonlySet<string> = new Set([
  'one',
  'pr',
  'pull',
  'request',
  'card',
  'task',
  'session',
  'sessione',
  'sesion',
  'sitzung',
  'agent',
  'agente',
  'workflow',
  'project',
  'progetto',
  'proyecto',
  'projet',
  'projekt',
  'meeting',
  'riunione',
  'reunion',
  'besprechung',
  'branch',
  'ramo',
  'plan',
  'piano',
  'document',
  'documento',
  'terminal',
  'terminale',
  'tab',
  'scheda',
  'comment',
  'commento',
  'reminder',
  'promemoria',
  'recordatorio',
  'rappel',
  'erinnerung',
  'wireframe',
  'report',
  'chat',
  'issue',
  'ticket',
  'error',
  'errore',
  'port',
  'porta',
  'worktree',
  'question',
  'domanda',
]);

export const deixisOf = ({ spoken }: Params): Deixis | null => {
  const words = wordsOf({ text: spoken }).filter((word) => !STOP_WORDS.has(word));
  if (words.length === 0) {
    return 'screen';
  }
  const pointers = words.filter((word) => !KIND_NOUNS.has(word));
  if (pointers.length === 0) {
    return null;
  }
  if (pointers.every((word) => SCREEN_WORDS.has(word))) {
    return 'screen';
  }
  if (pointers.every((word) => OUTCOME_WORDS.has(word))) {
    return 'outcome';
  }
  return null;
};
