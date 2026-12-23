import { shortcutKeysOf } from '../../../shared/keyboard/shortcutKeysOf';
import { UNHEARD_LINE } from '../unheardLine';

export const LISTEN_NOTES = {
  sends: 'While it listens, every phrase it hears goes as text to the AI provider you chose.',
  quiet: 'Stopped listening after a quiet minute.',
  moved: 'Stopped listening. Another Goodboy window has the microphone now.',
  deviceLost: 'Stopped listening. The microphone is gone.',
  meetingStopped: 'Stopped listening. A meeting is being recorded.',
  unheard: UNHEARD_LINE,
  meeting: `A meeting is being recorded. Hold ${shortcutKeysOf({ id: 'voice.talk' }).join(' ')} to talk.`,
  busy: 'Another Goodboy window is using the microphone.',
} as const;
