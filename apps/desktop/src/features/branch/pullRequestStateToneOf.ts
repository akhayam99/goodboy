import {
  GitBranch,
  GitMerge,
  GitPullRequest,
  GitPullRequestArrow,
  GitPullRequestClosed,
  GitPullRequestDraft,
  type IconGlyph,
} from '@goodboy/ui/icons';
import { tintClasses, type Tone } from '@goodboy/ui';
import {
  PULL_REQUEST_PRESENTATION,
  type PullRequestPresentationState,
} from '../../shared/utils/pullRequestPresentation';

type Params = {
  readonly state: PullRequestPresentationState;
};

export type PullRequestStateTone = {
  readonly icon: IconGlyph;
  readonly tone: Tone;
  readonly iconClass: string;
};

const STATE_ICON: Readonly<Record<PullRequestPresentationState, IconGlyph>> = {
  none: GitBranch,
  draft: GitPullRequestDraft,
  open: GitPullRequest,
  approved: GitPullRequest,
  queued: GitPullRequestArrow,
  merged: GitMerge,
  closed: GitPullRequestClosed,
};

export const pullRequestStateToneOf = ({ state }: Params): PullRequestStateTone => {
  const { tone } = PULL_REQUEST_PRESENTATION[state];
  return {
    icon: STATE_ICON[state],
    tone,
    iconClass: state === 'none' ? '' : tintClasses(tone).icon,
  };
};
