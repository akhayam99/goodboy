import { isOffered } from '../../shared/platform/isOffered';

export const CALL_CHIP_LABEL = isOffered({ thing: 'transcripts' })
  ? 'Offer to transcribe when a call starts'
  : 'Tell me before a meeting starts';

export const CALL_CHIP_HELP = isOffered({ thing: 'transcripts' })
  ? 'Nothing is recorded until you press Start transcribing.'
  : 'Five minutes before, with the link to join.';

export const CALL_CHIP_DETAILS =
  "A notice five minutes before a meeting. On by default. With Goodboy in front it is a toast. Over another app it is a small window in the bottom right corner. A meeting with no link only reminds you. On a Mac that can transcribe, it also opens when a call is heard in an app or browser it knows: each app's id and two on or off flags for sound in and out are read, only the call apps and browsers it knows are kept, and the rest is dropped. Nothing is captured until you press Start transcribing. Off, calls aren't noticed.";
