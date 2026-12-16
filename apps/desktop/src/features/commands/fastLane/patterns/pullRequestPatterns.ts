import type { FastEntry } from '../fastTypes';

export const PULL_REQUEST_PATTERNS: ReadonlyArray<FastEntry> = [
  {
    commandId: 'pullRequest.merge',
    phrases: {
      it: ['fai il merge della pull request {pullRequest}', 'mergia la pr {pullRequest}'],
      en: ['merge pull request {pullRequest}', 'merge pr {pullRequest}'],
      es: ['fusiona la pull request {pullRequest}'],
      fr: ['fusionne la pull request {pullRequest}'],
      de: ['merge den pull request {pullRequest}'],
    },
  },
  {
    commandId: 'pullRequest.mergeWhenGreen',
    phrases: {
      it: ['fai il merge della pr {pullRequest} quando è verde'],
      en: ['merge pr {pullRequest} when green', 'merge pull request {pullRequest} when green'],
    },
  },
  {
    commandId: 'pullRequest.close',
    phrases: {
      it: ['chiudi la pull request {pullRequest}', 'chiudi la pr {pullRequest}'],
      en: ['close pull request {pullRequest}', 'close pr {pullRequest}'],
      es: ['cierra la pull request {pullRequest}'],
      fr: ['ferme la pull request {pullRequest}'],
      de: ['schließe den pull request {pullRequest}'],
    },
  },
  {
    commandId: 'pullRequest.reopen',
    phrases: {
      it: ['riapri la pull request {pullRequest}', 'riapri la pr {pullRequest}'],
      en: ['reopen pull request {pullRequest}', 'reopen pr {pullRequest}'],
    },
  },
  {
    commandId: 'pullRequest.markReady',
    phrases: {
      it: ['segna la pr {pullRequest} come pronta'],
      en: ['mark pr {pullRequest} as ready', 'mark pull request {pullRequest} ready'],
    },
  },
  {
    commandId: 'pullRequest.openOnGithub',
    phrases: {
      it: ['apri la pr {pullRequest} sul sito'],
      en: ['open pr {pullRequest} on github', 'open pull request {pullRequest} on the host'],
    },
  },
  {
    commandId: 'pullRequest.checkLog',
    phrases: {
      it: ['apri il log dei check della pr {pullRequest}'],
      en: ['open the check log of pr {pullRequest}'],
    },
  },
];
