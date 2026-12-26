import type { SpokenLanguage } from '../voiceTypes';

export type AppSentences = {
  readonly question: string;
  readonly confirm: string;
  readonly both: string;
  readonly all: string;
  readonly mergeOf: string;
  readonly numberOf: string;
  readonly and: string;
  readonly failed: string;
  readonly missed: string;
  readonly started: string;
  readonly verbs: Readonly<Record<string, string>>;
};

export const APP_SENTENCES: Readonly<Record<SpokenLanguage, AppSentences>> = {
  en: {
    question: 'Which one?',
    confirm: 'Go ahead?',
    both: 'Do both?',
    all: 'Do all of them?',
    mergeOf: 'Merge {items}?',
    numberOf: '{number}',
    and: 'and',
    failed: "That didn't work.",
    missed: "I didn't get that.",
    started: 'Started.',
    verbs: {
      merge: 'Merge it?',
      push: 'Push it?',
      delete: 'Delete it?',
      remove: 'Remove it?',
      send: 'Send it?',
      approve: 'Approve it?',
      close: 'Close it?',
      stop: 'Stop it?',
      start: 'Start it?',
    },
  },
  it: {
    question: 'Quale intendi?',
    confirm: 'Procedo?',
    both: 'Procedo con tutte e due?',
    all: 'Procedo con tutte?',
    mergeOf: 'Unisco {items}?',
    numberOf: 'la {number}',
    and: 'e',
    failed: 'Non ha funzionato.',
    missed: 'Non ho capito.',
    started: 'Avviato.',
    verbs: {
      merge: 'Faccio il merge?',
      push: 'Faccio il push?',
      delete: 'Lo elimino?',
      remove: 'Lo rimuovo?',
      send: 'Lo mando?',
      approve: 'Approvo?',
      close: 'Chiudo?',
      stop: 'Lo fermo?',
      start: 'Lo avvio?',
    },
  },
  es: {
    question: '¿Cuál?',
    confirm: '¿Sigo?',
    both: '¿Sigo con las dos?',
    all: '¿Sigo con todas?',
    mergeOf: '¿Fusiono {items}?',
    numberOf: 'la {number}',
    and: 'y',
    failed: 'No ha funcionado.',
    missed: 'No lo he entendido.',
    started: 'En marcha.',
    verbs: {
      merge: '¿Hago el merge?',
      push: '¿Hago el push?',
      delete: '¿Lo elimino?',
      remove: '¿Lo quito?',
      send: '¿Lo envío?',
      approve: '¿Lo apruebo?',
      close: '¿Lo cierro?',
      stop: '¿Lo paro?',
      start: '¿Lo inicio?',
    },
  },
  fr: {
    question: 'Lequel ?',
    confirm: 'Je continue ?',
    both: 'Je fais les deux ?',
    all: 'Je fais tout ?',
    mergeOf: 'Je fusionne {items} ?',
    numberOf: 'la {number}',
    and: 'et',
    failed: "Ça n'a pas marché.",
    missed: "Je n'ai pas compris.",
    started: "C'est lancé.",
    verbs: {
      merge: 'Je fais le merge ?',
      push: 'Je fais le push ?',
      delete: 'Je le supprime ?',
      remove: 'Je le retire ?',
      send: "Je l'envoie ?",
      approve: "J'approuve ?",
      close: 'Je le ferme ?',
      stop: "Je l'arrête ?",
      start: 'Je le lance ?',
    },
  },
  de: {
    question: 'Was genau meinst du?',
    confirm: 'Soll ich das machen?',
    both: 'Soll ich beides machen?',
    all: 'Soll ich alles machen?',
    mergeOf: 'Soll ich {items} zusammenführen?',
    numberOf: 'die {number}',
    and: 'und',
    failed: 'Das hat nicht geklappt.',
    missed: 'Das habe ich nicht verstanden.',
    started: 'Gestartet.',
    verbs: {
      merge: 'Soll ich das zusammenführen?',
      push: 'Soll ich pushen?',
      delete: 'Soll ich das löschen?',
      remove: 'Soll ich das entfernen?',
      send: 'Soll ich das senden?',
      approve: 'Soll ich das freigeben?',
      close: 'Soll ich das schließen?',
      stop: 'Soll ich das stoppen?',
      start: 'Soll ich das starten?',
    },
  },
};
