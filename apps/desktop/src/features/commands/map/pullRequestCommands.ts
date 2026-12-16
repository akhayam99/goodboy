import type { AnyVoiceCommand } from '../voiceCommand';
import type { PullRequestArg } from './pullRequestArg';
import { pullRequestActionCommand } from './pullRequestActionCommand';
import { PULL_REQUEST_CREATE } from './pullRequestCreate';

type MergeArg = PullRequestArg & {
  readonly method?: string;
};

const PR_ONLY = { pullRequest: { kind: 'pullRequest', isScreenDefault: true } } as const;

const MERGE_ARGS = {
  pullRequest: { kind: 'pullRequest', isScreenDefault: true },
  method: { kind: 'choice', isOptional: true, choices: ['squash', 'merge', 'rebase'] },
} as const;

type MethodParams = {
  readonly args: MergeArg;
};

const methodOf = ({ args }: MethodParams): string | null => args.method ?? null;

export const PULL_REQUEST_COMMANDS: ReadonlyArray<AnyVoiceCommand> = [
  PULL_REQUEST_CREATE,
  pullRequestActionCommand<MergeArg>({
    actionId: 'pullRequest.merge',
    verb: 'Merge',
    effect: 'host',
    args: MERGE_ARGS,
    choice: methodOf,
    isHeadGuarded: true,
    unchanged: 'The pull request was not merged.',
    keptNoun: 'merge',
    phrases: {
      it: ['fai il merge della pull request', 'mergia la pull request', 'unisci la pull request'],
      en: ['merge the pull request', 'merge this pull request', 'merge the pr'],
      es: ['fusiona la pull request'],
      fr: ['fusionne la pull request'],
      de: ['merge den pull request'],
    },
  }),
  pullRequestActionCommand<MergeArg>({
    actionId: 'pullRequest.mergeWhenGreen',
    verb: 'Merge when the checks pass on',
    effect: 'host',
    args: MERGE_ARGS,
    choice: methodOf,
    isHeadGuarded: true,
    unchanged: 'Auto-merge was not turned on.',
    keptNoun: 'auto-merge',
    phrases: {
      it: ['fai il merge appena i check passano', 'mergia la pull request quando è verde'],
      en: ['merge when green', 'merge the pull request when the checks pass'],
      es: ['fusiona cuando los checks pasen'],
      fr: ['fusionne quand les checks passent'],
      de: ['merge sobald die checks grün sind'],
    },
  }),
  pullRequestActionCommand<PullRequestArg>({
    actionId: 'pullRequest.cancelAutoMerge',
    verb: 'Cancel auto-merge on',
    effect: 'host',
    args: PR_ONLY,
    unchanged: 'Auto-merge is still on.',
    keptNoun: 'cancel',
    phrases: {
      it: ["annulla l'auto-merge", 'ferma il merge automatico'],
      en: ['cancel auto-merge', 'stop the auto-merge'],
    },
  }),
  pullRequestActionCommand<PullRequestArg>({
    actionId: 'pullRequest.markReady',
    verb: 'Mark ready for review',
    effect: 'host',
    args: PR_ONLY,
    unchanged: 'The pull request is still a draft.',
    keptNoun: 'mark',
    phrases: {
      it: ['segna la pull request pronta per la review', 'la pull request è pronta'],
      en: ['mark the pull request ready for review', 'mark the pr as ready'],
      es: ['marca la pull request como lista'],
      fr: ['marque la pull request comme prête'],
      de: ['markiere den pull request als bereit'],
    },
  }),
  pullRequestActionCommand<PullRequestArg>({
    actionId: 'pullRequest.convertToDraft',
    verb: 'Convert to draft',
    effect: 'host',
    args: PR_ONLY,
    unchanged: 'The pull request is still open for review.',
    keptNoun: 'conversion',
    phrases: {
      it: ['riporta la pull request in bozza', 'metti la pull request in draft'],
      en: ['convert the pull request to draft', 'turn the pr back into a draft'],
    },
  }),
  pullRequestActionCommand<PullRequestArg>({
    actionId: 'pullRequest.close',
    verb: 'Close',
    effect: 'host',
    args: PR_ONLY,
    unchanged: 'The pull request is still open.',
    keptNoun: 'close',
    phrases: {
      it: ['chiudi la pull request senza fare il merge', 'chiudi la pull request'],
      en: ['close the pull request without merging', 'close the pull request'],
      es: ['cierra la pull request'],
      fr: ['ferme la pull request'],
      de: ['schließe den pull request'],
    },
  }),
  pullRequestActionCommand<PullRequestArg>({
    actionId: 'pullRequest.reopen',
    verb: 'Reopen',
    effect: 'host',
    args: PR_ONLY,
    unchanged: 'The pull request is still closed.',
    keptNoun: 'reopen',
    phrases: {
      it: ['riapri la pull request'],
      en: ['reopen the pull request'],
      es: ['reabre la pull request'],
      fr: ['rouvre la pull request'],
      de: ['öffne den pull request wieder'],
    },
  }),
  pullRequestActionCommand<PullRequestArg>({
    actionId: 'pullRequest.openOnGithub',
    verb: 'Open on the host',
    effect: 'navigate',
    args: PR_ONLY,
    phrases: {
      it: ['apri la pull request sul sito', 'apri la pull request su github'],
      en: ['open the pull request on the host', 'open the pull request on github'],
    },
  }),
  pullRequestActionCommand<PullRequestArg>({
    actionId: 'pullRequest.checkLog',
    verb: 'Open the check log of',
    effect: 'navigate',
    args: PR_ONLY,
    phrases: {
      it: ['apri il log dei check', 'mostrami perché i check falliscono'],
      en: ['open the check log', 'show me why the checks fail'],
    },
  }),
  pullRequestActionCommand<PullRequestArg>({
    actionId: 'pullRequest.writeReview',
    verb: 'Start a review of',
    effect: 'navigate',
    args: PR_ONLY,
    phrases: {
      it: ['scrivi una review della pull request', 'inizia la review della pull request'],
      en: ['write a review of the pull request', 'start reviewing the pull request'],
    },
  }),
  pullRequestActionCommand<PullRequestArg>({
    actionId: 'pullRequest.editDetails',
    verb: 'Edit the title and description of',
    effect: 'navigate',
    args: PR_ONLY,
    phrases: {
      it: ['modifica titolo e descrizione della pull request'],
      en: ['edit the pull request title and description'],
    },
  }),
  pullRequestActionCommand<PullRequestArg>({
    actionId: 'pullRequest.requestReview',
    verb: 'Request a review on',
    effect: 'navigate',
    args: PR_ONLY,
    phrases: {
      it: ['chiedi una review per la pull request'],
      en: ['request a review on the pull request'],
    },
  }),
  pullRequestActionCommand<PullRequestArg>({
    actionId: 'pullRequest.remindWhenGreen',
    verb: 'Remind me when the checks pass on',
    effect: 'write',
    args: PR_ONLY,
    phrases: {
      it: ['avvisami quando la CI è verde', 'ricordami quando i check passano'],
      en: ['remind me when CI is green', 'tell me when the checks pass'],
    },
  }),
];
