import type { VoiceCatalogEntry, VoicePromptInput } from './voiceTypes';

const CATALOG: ReadonlyArray<VoiceCatalogEntry> = [
  {
    id: 'place.open',
    args: [
      {
        name: 'place',
        kind: 'place',
        shape: 'choice',
        isOptional: false,
        choices: ['board', 'calendar', 'inbox'],
        choiceLabels: ['Board', 'Calendar', 'Tasks'],
      },
    ],
    description: 'Said like: "open the calendar", "apri il calendario".',
  },
  {
    id: 'session.open',
    args: [{ name: 'session', kind: 'session', shape: 'object', isOptional: false, choices: [] }],
    description: 'Said like: "open the webhooks session".',
  },
  {
    id: 'session.archive',
    args: [{ name: 'session', kind: 'session', shape: 'object', isOptional: false, choices: [] }],
    description: 'Said like: "archive this session".',
  },
  {
    id: 'lead.send',
    args: [
      { name: 'session', kind: 'session', shape: 'object', isOptional: false, choices: [] },
      { name: 'text', kind: 'text', shape: 'text', isOptional: false, choices: [] },
    ],
    description: 'Said like: "tell the lead to wait for CI".',
  },
  {
    id: 'session.setLimit',
    args: [
      { name: 'session', kind: 'session', shape: 'object', isOptional: true, choices: [] },
      { name: 'amount', kind: 'money', shape: 'number', isOptional: false, choices: [] },
    ],
    description: 'Said like: "set the limit to 5 dollars".',
  },
];

export const VOICE_FIXTURE: VoicePromptInput = {
  catalog: CATALOG,
  screen: {
    place: 'session',
    titles: ['Retry webhooks without double credit', 'reviewer'],
  },
  utterance: 'apri la sessione dei webhook di payments e archiviala',
  language: 'it',
};
