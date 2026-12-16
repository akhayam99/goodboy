import type { FastEntry } from '../fastTypes';

export const CURRENT_PATTERNS: ReadonlyArray<FastEntry> = [
  {
    commandId: 'session.archive',
    phrases: {
      it: ['archivia questa sessione', 'archivia la sessione', 'metti via questa sessione'],
      en: ['archive this session', 'archive the session'],
      es: ['archiva esta sesión'],
      fr: ['archive cette session'],
      de: ['archiviere diese sitzung'],
    },
  },
  {
    commandId: 'session.delete',
    phrases: {
      it: ['elimina questa sessione', 'butta via questa sessione'],
      en: ['delete this session'],
      es: ['elimina esta sesión'],
      fr: ['supprime cette session'],
      de: ['lösche diese sitzung'],
    },
  },
  {
    commandId: 'session.pin',
    phrases: {
      it: ['fissa questa sessione', 'fissa in alto questa sessione'],
      en: ['pin this session', 'pin this session to the top'],
    },
  },
  {
    commandId: 'session.unpin',
    phrases: {
      it: ['stacca questa sessione'],
      en: ['unpin this session'],
    },
  },
  {
    commandId: 'session.markRead',
    phrases: {
      it: ['segna questa sessione come letta', 'segna come letta questa sessione'],
      en: ['mark this session as read', 'mark it read'],
    },
  },
  {
    commandId: 'session.refresh',
    phrases: {
      it: ['aggiorna questa sessione'],
      en: ['refresh this session'],
    },
  },
  {
    commandId: 'lead.allow',
    phrases: {
      it: ['consenti', 'consenti la richiesta', 'dai il permesso'],
      en: ['allow that', 'allow it', 'give the lead the go ahead'],
    },
  },
  {
    commandId: 'lead.deny',
    phrases: {
      it: ['nega', 'rifiuta la richiesta', 'dì di no al lead'],
      en: ['deny that', 'deny it', 'say no to the lead', 'reject the request'],
    },
  },
  {
    commandId: 'lead.stop',
    phrases: {
      it: ['ferma il lead', 'stoppa il lead'],
      en: ['stop the lead'],
    },
  },
  {
    commandId: 'plan.approve',
    phrases: {
      it: ['approva il piano', 'approva questo piano'],
      en: ['approve the plan', 'approve this plan'],
    },
  },
  {
    commandId: 'session.clearLimit',
    phrases: {
      it: ['togli il limite', 'rimuovi il limite'],
      en: ['clear the limit', 'remove the limit'],
    },
  },
];
