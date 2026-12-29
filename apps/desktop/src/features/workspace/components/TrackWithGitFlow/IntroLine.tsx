import type { FirstCommitPlan } from '@goodboy/types';
import { computerWord } from '../../../../shared/platform/computerWord';

type Props = {
  readonly plan: FirstCommitPlan;
};

const authorOf = ({ plan }: Props): string =>
  plan.author.isFallback
    ? `as ${plan.author.name} <${plan.author.email}>, since git has no name and email set on this ${computerWord()}`
    : `as ${plan.author.name} <${plan.author.email}> from your git settings`;

export const IntroLine = ({ plan }: Props) =>
  plan.start === 'no_git' ? (
    <p className="text-meta text-muted-foreground">
      <span className="text-code text-foreground">git init</span> runs on a branch called{' '}
      {plan.branch} and a first commit of these files is made, {authorOf({ plan })}. Nothing leaves
      this {computerWord()}: there is no remote until you publish.
    </p>
  ) : (
    <p className="text-meta text-muted-foreground">
      This folder already has git with no commits yet. A first commit of these files is made on{' '}
      {plan.branch}, {authorOf({ plan })}. Nothing leaves this {computerWord()}: there is no remote
      until you publish.
    </p>
  );
