import type { AnyVoiceCommand } from '../voiceCommand';
import { SESSION_ARCHIVE } from './sessionArchive';
import { SESSION_ASK_ABOUT } from './sessionAskAbout';
import { SESSION_CLEAR_LIMIT } from './sessionClearLimit';
import { SESSION_CREATE } from './sessionCreate';
import { SESSION_EFFORT } from './sessionEffort';
import { SESSIONS_MARK_READ } from './sessionsMarkRead';
import { SESSION_START } from './sessionStart';
import { SESSION_START_RUN } from './sessionStartRun';
import { SESSION_OPEN } from './sessionOpen';
import { SESSION_RENAME } from './sessionRename';
import { SESSION_SET_LIMIT } from './sessionSetLimit';
import { sessionActionCommand } from './sessionActionCommand';

export const SESSION_COMMANDS: ReadonlyArray<AnyVoiceCommand> = [
  SESSION_CREATE,
  SESSION_START,
  SESSION_START_RUN,
  SESSION_OPEN,
  SESSION_RENAME,
  SESSION_ARCHIVE,
  SESSION_SET_LIMIT,
  SESSION_CLEAR_LIMIT,
  SESSION_ASK_ABOUT,
  SESSION_EFFORT,
  SESSIONS_MARK_READ,
  sessionActionCommand({
    actionId: 'session.writeFromWork',
    verb: 'Draft the title and goal from the linked work of',
    effect: 'write',
    risk: 'act',
    undo: 'none',
    phrases: {
      it: ['scrivi titolo e obiettivo dal lavoro collegato', 'prendi il goal dalla issue'],
      en: ['write the title and goal from the linked work', 'take the goal from the issue'],
    },
  }),
  sessionActionCommand({
    actionId: 'session.pin',
    restoredText: 'Pin removed',
    verb: 'Pin',
    effect: 'write',
    undo: { inverse: 'session.unpin' },
    hasInverse: true,
    phrases: {
      it: ['fissa in alto la sessione', 'fissa la sessione'],
      en: ['pin the session', 'pin this session to the top'],
    },
  }),
  sessionActionCommand({
    actionId: 'session.unpin',
    restoredText: 'Pin restored',
    verb: 'Unpin',
    effect: 'write',
    undo: { inverse: 'session.pin' },
    hasInverse: true,
    phrases: {
      it: ['stacca la sessione', 'togli la sessione dai fissati'],
      en: ['unpin the session', 'remove the pin'],
    },
  }),
  sessionActionCommand({
    actionId: 'session.restore',
    restoredText: 'Session archived again',
    verb: 'Restore',
    unchanged: 'The session was not restored. It is still archived.',
    effect: 'write',
    undo: { inverse: 'session.archive' },
    hasInverse: true,
    phrases: {
      it: ['ripristina la migrazione parquet', 'ripristina la sessione'],
      en: ['restore the parquet migration', 'bring the session back'],
    },
  }),
  sessionActionCommand({
    actionId: 'session.delete',
    keptNoun: 'deletion',
    verb: 'Delete',
    effect: 'delete',
    undo: 'none',
    phrases: {
      it: ['butta via la sessione', 'elimina la sessione parquet', 'cancella la sessione'],
      en: ['delete the parquet session', 'delete this session'],
    },
  }),
  sessionActionCommand({
    actionId: 'session.markRead',
    restoredText: 'Marked unread again',
    verb: 'Mark as read',
    effect: 'write',
    undo: { inverse: 'session.markUnread' },
    hasInverse: true,
    phrases: {
      it: ['segna la sessione come letta', 'segna come letto'],
      en: ['mark the session as read', 'mark it read'],
    },
  }),
  sessionActionCommand({
    actionId: 'session.markUnread',
    restoredText: 'Marked read again',
    verb: 'Mark as unread',
    effect: 'write',
    undo: { inverse: 'session.markRead' },
    hasInverse: true,
    phrases: {
      it: ['segna la sessione come da leggere', 'segna come non letto'],
      en: ['mark the session as unread', 'mark it unread'],
    },
  }),
  sessionActionCommand({
    actionId: 'session.stopAll',
    restoredText: 'Agents resumed',
    verb: 'Stop everything in',
    effect: 'write',
    risk: 'act',
    undo: 'toast',
    phrases: {
      it: ['ferma tutto nella sessione', 'stoppa tutti gli agenti'],
      en: ['stop everything in the session', 'stop all agents'],
    },
  }),
  sessionActionCommand({
    actionId: 'session.openBeside',
    verb: 'Open beside',
    effect: 'navigate',
    undo: 'none',
    phrases: {
      it: ['aprila di fianco', 'apri la sessione accanto'],
      en: ['open it beside', 'open the session side by side'],
    },
  }),
  sessionActionCommand({
    actionId: 'session.diff',
    verb: 'Show the changes of',
    effect: 'navigate',
    undo: 'none',
    phrases: {
      it: ['mostrami le modifiche', 'fammi vedere il diff'],
      en: ['show me the changes', 'show the diff'],
    },
  }),
  sessionActionCommand({
    actionId: 'session.review',
    verb: 'Open the review of',
    effect: 'navigate',
    undo: 'none',
    phrases: {
      it: ['apri la review', 'vai alla review'],
      en: ['open the review', 'go to the review'],
    },
  }),
  sessionActionCommand({
    actionId: 'session.refresh',
    verb: 'Refresh',
    effect: 'write',
    undo: 'none',
    phrases: {
      it: ['aggiorna la sessione', 'ricarica la sessione'],
      en: ['refresh the session', 'reload the session'],
    },
  }),
  sessionActionCommand({
    actionId: 'session.pinnedUp',
    restoredText: 'Pin order restored',
    verb: 'Move the pin up for',
    effect: 'write',
    undo: { inverse: 'session.pinnedDown' },
    hasInverse: true,
    phrases: {
      it: ['sposta la sessione più in alto tra i fissati', 'sali di una posizione'],
      en: ['move the pinned session up', 'move the pin up'],
    },
  }),
  sessionActionCommand({
    actionId: 'session.pinnedDown',
    restoredText: 'Pin order restored',
    verb: 'Move the pin down for',
    effect: 'write',
    undo: { inverse: 'session.pinnedUp' },
    hasInverse: true,
    phrases: {
      it: ['sposta la sessione più in basso tra i fissati', 'scendi di una posizione'],
      en: ['move the pinned session down', 'move the pin down'],
    },
  }),
  sessionActionCommand({
    actionId: 'session.maximize',
    verb: 'Maximize',
    effect: 'write',
    undo: 'none',
    phrases: {
      it: ['massimizza la sessione', 'a schermo intero'],
      en: ['maximize the session', 'make it fill the stage'],
    },
  }),
  sessionActionCommand({
    actionId: 'session.closePane',
    verb: 'Close the pane of',
    effect: 'write',
    undo: 'none',
    phrases: {
      it: ['chiudi il pannello della sessione', 'chiudi il riquadro'],
      en: ['close the session pane', 'close this pane'],
    },
  }),
  sessionActionCommand({
    actionId: 'session.moveLeft',
    verb: 'Shift left',
    effect: 'write',
    undo: 'none',
    phrases: {
      it: ['sposta la sessione a sinistra', 'mettila a sinistra'],
      en: ['move the session to the left', 'put it on the left'],
    },
  }),
  sessionActionCommand({
    actionId: 'session.moveRight',
    verb: 'Shift right',
    effect: 'write',
    undo: 'none',
    phrases: {
      it: ['sposta la sessione a destra', 'mettila a destra'],
      en: ['move the session to the right', 'put it on the right'],
    },
  }),
  sessionActionCommand({
    actionId: 'session.moveAbove',
    verb: 'Move to the top',
    effect: 'write',
    undo: 'none',
    phrases: {
      it: ['sposta la sessione in alto', 'mettila sopra'],
      en: ['move the session to the top', 'put it on top'],
    },
  }),
  sessionActionCommand({
    actionId: 'session.moveBelow',
    verb: 'Move to the bottom',
    effect: 'write',
    undo: 'none',
    phrases: {
      it: ['sposta la sessione in basso', 'mettila sotto'],
      en: ['move the session to the bottom', 'put it underneath'],
    },
  }),
];
