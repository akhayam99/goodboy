import type { AnyVoiceCommand } from '../voiceCommand';
import { SESSION_CLEAN_UP_MERGED } from './sessionCleanUpMerged';
import { sessionActionCommand } from './sessionActionCommand';

export const SESSION_WORK_COMMANDS: ReadonlyArray<AnyVoiceCommand> = [
  SESSION_CLEAN_UP_MERGED,
  sessionActionCommand({
    actionId: 'session.rebaseAll',
    verb: 'Rebase every branch behind in',
    effect: 'write',
    risk: 'act',
    undo: 'none',
    unchanged: 'Nothing was rebased.',
    phrases: {
      it: ['rebasa tutti i branch indietro', 'aggiorna tutti i branch su main'],
      en: ['rebase all the branches that are behind', 'update every branch on main'],
      es: ['haz rebase de todas las ramas atrasadas'],
      fr: ['rebase toutes les branches en retard'],
      de: ['rebase alle zurückliegenden Branches'],
    },
  }),
  sessionActionCommand({
    actionId: 'session.abortRebaseAll',
    verb: 'Abort the rebase of',
    effect: 'write',
    risk: 'act',
    undo: 'none',
    unchanged: 'No rebase is running.',
    phrases: {
      it: ['interrompi il rebase di tutti', 'annulla il rebase generale'],
      en: ['abort the rebase of all branches', 'stop rebasing everything'],
      es: ['aborta el rebase de todas las ramas'],
      fr: ['annule le rebase de toutes les branches'],
      de: ['breche das Rebase aller Branches ab'],
    },
  }),
  sessionActionCommand({
    actionId: 'session.editor',
    verb: 'Open in the editor',
    effect: 'navigate',
    undo: 'none',
    unchanged: 'The editor did not open.',
    phrases: {
      it: ["apri la sessione nell'editor", "apri la cartella nell'editor"],
      en: ['open the session in the editor', 'open the folder in my editor'],
      es: ['abre la sesión en el editor'],
      fr: ["ouvre la session dans l'éditeur"],
      de: ['öffne die Sitzung im Editor'],
    },
  }),
  sessionActionCommand({
    actionId: 'session.terminalApp',
    verb: 'Open in the terminal app',
    effect: 'navigate',
    undo: 'none',
    unchanged: 'The terminal app did not open.',
    phrases: {
      it: ["apri la sessione nell'app terminale", 'apri la cartella nel terminale esterno'],
      en: ['open the session in the terminal app', 'open the folder in the external terminal'],
      es: ['abre la sesión en la app de terminal'],
      fr: ["ouvre la session dans l'app terminal"],
      de: ['öffne die Sitzung in der Terminal-App'],
    },
  }),
  sessionActionCommand({
    actionId: 'session.openWorktreeTerminal',
    verb: 'Open a terminal in the worktree of',
    effect: 'navigate',
    undo: 'none',
    unchanged: 'The terminal did not open.',
    phrases: {
      it: ['apri il terminale nella cartella di lavoro', 'terminale nel worktree'],
      en: ['open a terminal in the worktree', 'open a terminal in the working folder'],
      es: ['abre un terminal en el worktree'],
      fr: ['ouvre un terminal dans le worktree'],
      de: ['öffne ein Terminal im Worktree'],
    },
  }),
  sessionActionCommand({
    actionId: 'session.linkIssue',
    verb: 'Open the link-work field of',
    effect: 'navigate',
    undo: 'none',
    unchanged: 'The link-work field did not open.',
    phrases: {
      it: ['collega un lavoro alla sessione', 'collega una issue'],
      en: ['link work to the session', 'link an issue to this session'],
      es: ['vincula una issue a la sesión'],
      fr: ['lie une issue à la session'],
      de: ['verknüpfe ein Issue mit der Sitzung'],
    },
  }),
];
