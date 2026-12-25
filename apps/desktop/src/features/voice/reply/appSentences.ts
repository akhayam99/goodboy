import type { SpokenLanguage } from '../voiceTypes';

export type AppSentences = {
  readonly question: string;
  readonly confirm: string;
  readonly verbs: Readonly<Record<string, string>>;
};

export const APP_SENTENCES: Readonly<Record<SpokenLanguage, AppSentences>> = {
  en: {
    question: 'Which one do you mean?',
    confirm: 'Do you confirm?',
    verbs: {
      merge: 'Do you confirm the merge?',
      push: 'Do you confirm the push?',
      delete: 'Do you confirm the deletion?',
      remove: 'Do you confirm the removal?',
      send: 'Do you confirm sending it?',
      approve: 'Do you confirm the approval?',
      close: 'Do you confirm closing it?',
      stop: 'Do you confirm the stop?',
      start: 'Do you confirm the start?',
    },
  },
  it: {
    question: 'Quale intendi?',
    confirm: 'Confermi?',
    verbs: {
      merge: 'Confermi il merge?',
      push: 'Confermi il push?',
      delete: "Confermi l'eliminazione?",
      remove: 'Confermi la rimozione?',
      send: "Confermi l'invio?",
      approve: "Confermi l'approvazione?",
      close: 'Confermi la chiusura?',
      stop: 'Confermi lo stop?',
      start: "Confermi l'avvio?",
    },
  },
  es: {
    question: '¿A cuál te refieres?',
    confirm: '¿Lo confirmas?',
    verbs: {
      merge: '¿Confirmas el merge?',
      push: '¿Confirmas el push?',
      delete: '¿Confirmas la eliminación?',
      remove: '¿Confirmas que lo quito?',
      send: '¿Confirmas el envío?',
      approve: '¿Confirmas la aprobación?',
      close: '¿Confirmas el cierre?',
      stop: '¿Confirmas que lo paro?',
      start: '¿Confirmas el inicio?',
    },
  },
  fr: {
    question: 'Tu parles de quoi exactement ?',
    confirm: 'Tu confirmes ?',
    verbs: {
      merge: 'Tu confirmes le merge ?',
      push: 'Tu confirmes le push ?',
      delete: 'Tu confirmes que je supprime ça ?',
      remove: 'Tu confirmes que je retire ça ?',
      send: "Tu confirmes l'envoi ?",
      approve: "Tu confirmes l'approbation ?",
      close: 'Tu confirmes la fermeture ?',
      stop: "Tu confirmes l'arrêt ?",
      start: 'Tu confirmes le lancement ?',
    },
  },
  de: {
    question: 'Was genau meinst du?',
    confirm: 'Soll ich das machen?',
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
