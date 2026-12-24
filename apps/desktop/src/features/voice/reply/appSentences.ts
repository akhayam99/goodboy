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
      remove: '¿Confirmas que se quite?',
      send: '¿Confirmas el envío?',
      approve: '¿Confirmas la aprobación?',
      close: '¿Confirmas el cierre?',
      stop: '¿Confirmas la parada?',
      start: '¿Confirmas el inicio?',
    },
  },
  fr: {
    question: 'Tu parles duquel ?',
    confirm: 'Tu confirmes ?',
    verbs: {
      merge: 'Tu confirmes le merge ?',
      push: 'Tu confirmes le push ?',
      delete: 'Tu confirmes la suppression ?',
      remove: 'Tu confirmes le retrait ?',
      send: "Tu confirmes l'envoi ?",
      approve: "Tu confirmes l'approbation ?",
      close: 'Tu confirmes la fermeture ?',
      stop: "Tu confirmes l'arrêt ?",
      start: 'Tu confirmes le lancement ?',
    },
  },
  de: {
    question: 'Was genau meinst du?',
    confirm: 'Bestätigst du das?',
    verbs: {
      merge: 'Bestätigst du den Merge?',
      push: 'Bestätigst du den Push?',
      delete: 'Bestätigst du das Löschen?',
      remove: 'Bestätigst du das Entfernen?',
      send: 'Bestätigst du das Senden?',
      approve: 'Bestätigst du die Freigabe?',
      close: 'Bestätigst du das Schließen?',
      stop: 'Bestätigst du den Stopp?',
      start: 'Bestätigst du den Start?',
    },
  },
};
