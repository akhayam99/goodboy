import { shortcutKeysOf } from '../../../shared/keyboard/shortcutKeysOf';

export const LISTEN_NOTES = {
  sends: 'While it listens, every phrase it hears goes as text to the AI provider you chose.',
  quiet: 'Stopped listening after a quiet minute.',
  moved: 'Stopped listening. Another Goodboy window has the microphone now.',
  deviceLost: 'Stopped listening. The microphone is gone.',
  unheard: "Couldn't turn that phrase into words. Say it again.",
  meeting: `A meeting is being recorded. Hold ${shortcutKeysOf({ id: 'voice.talk' }).join(' ')} to talk.`,
  busy: 'Another Goodboy window is using the microphone.',
} as const;
