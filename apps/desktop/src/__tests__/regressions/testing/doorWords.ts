import type { SystemThing } from '../../../shared/platform/offers';

export const DOOR_WORDS = {
  agentsInBrowser: /start a scout|scouts? (?:can )?works? in/i,
  browserPageTools: /developer tools|clear (?:the )?(?:site|cookies)|page tools/i,
  browserPane:
    /browser (?:panel|pane|tabs?|page)|\bGo to Browser\b|maximize the browser|beside the chat|links in session/i,
  desktopGlass: /desktop (?:shows )?behind/i,
  fnKey: /\bfn\b/,
  folderPrivacy: /full disk access|files and folders/i,
  iconNumber: /\bbadge|red number|number on the/i,
  menuBar: /menu bar|\bmacOS\b/i,
  monitoring: /monitoring|\bports?\b/i,
  phone: /iphone|\bphone\b/i,
  replyVoice: /aloud|spoken repl|reply voice|replies out loud|reads? .*to me/i,
  runningWithNoWindow: /keeps? running (?:in the dock|with no window)/i,
  systemCalendar: /mac's calendars?|calendar app/i,
  systemContacts: /contacts app|your contacts/i,
  systemMail: /mail app|apple mail/i,
  talking:
    /microphone|\blisten(?!s\b)|hold to talk|\bto talk\b|\bspeak|\bspeech|\bvoice\b|dictat|say or type|by voice/i,
  transcripts:
    /\byour meetings\b|transcrib|meeting transcript|\brecord(?:s|ed|ing)? (?:a |the )?(?:call|meeting)/i,
  trash: /\bthe Trash\b/,
} as const satisfies Readonly<Record<SystemThing, RegExp>>;
