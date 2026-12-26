import type { FastEntry } from '../fastTypes';

export const SESSION_PATTERNS: ReadonlyArray<FastEntry> = [
  {
    commandId: 'session.open',
    phrases: {
      it: ['apri la sessione {session}', 'apri sessione {session}', 'vai alla sessione {session}'],
      en: [
        'open the {session} session',
        'open session {session}',
        'go to the {session} session',
        'switch to the {session} session',
      ],
      es: ['abre la sesión {session}', 've a la sesión {session}'],
      fr: ['ouvre la session {session}', 'va à la session {session}'],
      de: ['öffne die sitzung {session}', 'gehe zur sitzung {session}'],
    },
  },
  {
    commandId: 'session.openBeside',
    phrases: {
      it: ['apri la sessione {session} accanto a questa'],
      en: [
        'open the {session} session beside this one',
        'open the {session} session next to this one',
      ],
    },
  },
  {
    commandId: 'session.archive',
    phrases: {
      it: ['archivia la sessione {session}', 'metti via la sessione {session}'],
      en: ['archive the {session} session'],
      es: ['archiva la sesión {session}'],
      fr: ['archive la session {session}'],
      de: ['archiviere die sitzung {session}'],
    },
  },
  {
    commandId: 'session.delete',
    phrases: {
      it: ['elimina la sessione {session}', 'cancella la sessione {session}'],
      en: ['delete the {session} session', 'remove the {session} session'],
      es: ['elimina la sesión {session}'],
      fr: ['supprime la session {session}'],
      de: ['lösche die sitzung {session}'],
    },
  },
  {
    commandId: 'session.pin',
    phrases: {
      it: ['fissa in alto la sessione {session}', 'fissa la sessione {session}'],
      en: ['pin the {session} session'],
      es: ['fija la sesión {session}'],
      fr: ['épingle la session {session}'],
      de: ['hefte die sitzung {session} an'],
    },
  },
  {
    commandId: 'session.unpin',
    phrases: {
      it: ['stacca la sessione {session}', 'togli dai fissati la sessione {session}'],
      en: ['unpin the {session} session'],
      es: ['desfija la sesión {session}'],
      fr: ['désépingle la session {session}'],
      de: ['löse die sitzung {session} ab'],
    },
  },
  {
    commandId: 'session.restore',
    phrases: {
      it: ['ripristina la sessione {session}', 'ripristina {session}'],
      en: ['restore the {session} session', 'restore the {session}'],
      es: ['restaura la sesión {session}'],
      fr: ['restaure la session {session}'],
      de: ['stelle die sitzung {session} wieder her'],
    },
  },
  {
    commandId: 'session.markRead',
    phrases: {
      it: ['segna come letta la sessione {session}', 'segna la sessione {session} come letta'],
      en: ['mark the {session} session as read'],
    },
  },
  {
    commandId: 'session.markUnread',
    phrases: {
      it: ['segna la sessione {session} come da leggere', 'segna questa sessione come da leggere'],
      en: ['mark the {session} session as unread', 'mark this session as unread'],
    },
  },
  {
    commandId: 'session.refresh',
    phrases: {
      it: ['aggiorna la sessione {session}'],
      en: ['refresh the {session} session'],
      es: ['actualiza la sesión {session}'],
      fr: ['actualise la session {session}'],
      de: ['aktualisiere die sitzung {session}'],
    },
  },
  {
    commandId: 'session.stopAll',
    phrases: {
      it: ['ferma tutto nella sessione {session}'],
      en: ['stop everything in the {session} session'],
    },
  },
  {
    commandId: 'session.lens',
    fixed: { lens: 'overview' },
    phrases: {
      it: ["apri l'overview", "torna all'overview", 'apri la panoramica'],
      en: ['open the overview', 'go to the overview', 'go back to the overview'],
    },
  },
  {
    commandId: 'session.maximize',
    phrases: {
      it: [
        'massimizza la sessione',
        'ingrandisci la sessione',
        'metti a schermo intero',
        'schermo intero',
      ],
      en: [
        'maximize the session',
        'maximize this session',
        'full screen',
        'fullscreen',
        'expand full screen',
        'expand fullscreen',
        'make the session full screen',
      ],
    },
  },
  {
    commandId: 'session.closePane',
    phrases: {
      it: ['chiudi questo pannello'],
      en: ['close this pane'],
    },
  },
  {
    commandId: 'session.diff',
    phrases: {
      it: ['mostrami le modifiche', 'mostra le modifiche'],
      en: ['show me the changes', 'show the changes'],
    },
  },
  {
    commandId: 'session.rename',
    phrases: {
      it: ['rinomina la sessione in {title}', 'rinomina la sessione {session} in {title}'],
      en: [
        'rename the session to {title}',
        'rename this session to {title}',
        'rename the {session} session to {title}',
      ],
    },
  },
  {
    commandId: 'session.start',
    phrases: {
      it: ['avvia una sessione su {project} per {goal}'],
      en: ['start a session on {project} to {goal}'],
    },
  },
  {
    commandId: 'session.create',
    phrases: {
      it: ['nuova sessione su {project} per {goal}'],
      en: ['new session on {project} to {goal}'],
    },
  },
  {
    commandId: 'session.setLimit',
    phrases: {
      it: ['imposta il limite di {session} a {amount}'],
      en: ['set the limit of {session} to {amount}'],
    },
  },
  {
    commandId: 'session.ask',
    phrases: {
      it: ['chiedi alla sessione {question}'],
      en: ['ask the session {question}'],
    },
  },
];
