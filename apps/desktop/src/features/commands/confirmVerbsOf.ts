import { wordsOf } from './resolve/wordsOf';

type Params = {
  readonly verb: string;
};

const ITALIAN_FORMS: Readonly<Record<string, ReadonlyArray<string>>> = {
  merge: ['mergia', 'mergiala', 'mergialo', 'mergiali'],
  push: ['pusha', 'pushala', 'pushalo', 'pushali'],
  delete: ['elimina', 'eliminala', 'eliminalo', 'cancella', 'cancellala', 'cancellalo'],
  clear: ['svuota', 'svuotala', 'cancella', 'cancellala'],
  remove: ['rimuovi', 'rimuovila', 'rimuovilo'],
  send: ['invia', 'inviala', 'invialo', 'manda', 'mandala', 'mandalo'],
  allow: ['consenti', 'permetti'],
  approve: ['approva', 'approvala', 'approvalo'],
  raise: ['alza', 'alzala', 'alzalo'],
  close: ['chiudi', 'chiudila', 'chiudilo'],
  stop: ['ferma', 'fermala', 'fermalo'],
  disconnect: ['disconnetti'],
  unmount: ['smonta', 'smontala', 'smontalo'],
  run: ['esegui', 'avvia'],
  rebase: ['rebasa', 'rebasala', 'rebasalo'],
  update: ['aggiorna', 'aggiornala', 'aggiornalo'],
  open: ['apri', 'aprila', 'aprilo'],
  archive: ['archivia', 'archiviala', 'archivialo'],
  start: ['avvia', 'avviala', 'avvialo', 'lancia'],
  lend: ['presta', 'prestala', 'prestalo'],
};

export const confirmVerbsOf = ({ verb }: Params): ReadonlyArray<string> => {
  const words = wordsOf({ text: verb });
  const head = words[0];
  if (head === undefined) {
    return [];
  }
  return [words.join(' '), head, ...(ITALIAN_FORMS[head] ?? [])];
};
