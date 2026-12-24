import type { FastEntry } from '../fastTypes';

const PULL_REQUEST_IT = { pullRequest: { spoken: 'it' } } as const satisfies FastEntry['fixed'];
const SESSION_IT = { session: { spoken: 'it' } } as const satisfies FastEntry['fixed'];
const AGENT_IT = { agent: { spoken: 'it' } } as const satisfies FastEntry['fixed'];

const LISTED: ReadonlyArray<FastEntry> = [
  { said: 'the first one', it: ['ferma la prima', 'ferma il primo'], en: 'stop the first one' },
  {
    said: 'the second one',
    it: ['ferma la seconda', 'ferma il secondo'],
    en: 'stop the second one',
  },
  { said: 'the third one', it: ['ferma la terza', 'ferma il terzo'], en: 'stop the third one' },
].map(({ said, it, en }) => ({
  commandId: 'lead.stop',
  fixed: { session: { spoken: said } },
  phrases: { it, en: [en] },
}));

export const POINT_BACK_PATTERNS: ReadonlyArray<FastEntry> = [
  ...LISTED,
  {
    commandId: 'pullRequest.merge',
    fixed: PULL_REQUEST_IT,
    phrases: {
      it: ['mergiala', 'mergiala pure', 'fanne il merge', 'fai il merge', 'mergia'],
      en: ['merge it', 'merge that one', 'go ahead and merge it'],
    },
  },
  {
    commandId: 'pullRequest.openOnGithub',
    fixed: PULL_REQUEST_IT,
    phrases: {
      it: ['aprila', 'apri quella', 'apri la sua PR', 'apri la sua pull request'],
      en: ['open it', 'open that one', 'open its PR', 'open its pull request'],
    },
  },
  {
    commandId: 'session.open',
    fixed: SESSION_IT,
    phrases: {
      it: ['aprila', 'apri quella', 'portami lì', 'vai lì'],
      en: ['open it', 'open that one', 'take me there', 'go there'],
    },
  },
  {
    commandId: 'agent.open',
    fixed: AGENT_IT,
    phrases: {
      it: ['aprilo', 'apri quello'],
      en: ['open it', 'open that one'],
    },
  },
  {
    commandId: 'session.archive',
    fixed: SESSION_IT,
    phrases: {
      it: ['archiviala', 'archivia quella'],
      en: ['archive it', 'archive that one'],
    },
  },
  {
    commandId: 'session.pin',
    fixed: SESSION_IT,
    phrases: {
      it: ['fissala', 'fissala in alto', 'e fissala in alto'],
      en: ['pin it', 'pin that one'],
    },
  },
  {
    commandId: 'session.unpin',
    fixed: SESSION_IT,
    phrases: {
      it: ['staccala', 'togli il pin'],
      en: ['unpin it', 'unpin that one'],
    },
  },
  {
    commandId: 'session.rename',
    fixed: SESSION_IT,
    phrases: {
      it: ['rinominala in {title}', 'chiamala {title}'],
      en: ['rename it to {title}', 'now rename it to {title}', 'call it {title}'],
    },
  },
  {
    commandId: 'agent.stop',
    fixed: AGENT_IT,
    phrases: {
      it: ['fermalo', 'stoppalo'],
      en: ['stop it', 'then stop it'],
    },
  },
  {
    commandId: 'agent.message',
    fixed: AGENT_IT,
    phrases: {
      it: ['digli di {text}'],
      en: ['tell it to {text}'],
    },
  },
];
