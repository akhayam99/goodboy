import { describe, expect, it } from 'vitest';
import {
  GitBranch,
  GitMerge,
  GitPullRequest,
  GitPullRequestArrow,
  GitPullRequestClosed,
  GitPullRequestDraft,
} from '@goodboy/ui/icons';
import type { PullRequestPresentationState } from '../../shared/utils/pullRequestPresentation';
import { pullRequestStateToneOf } from './pullRequestStateToneOf';

const CASES: ReadonlyArray<{
  readonly state: PullRequestPresentationState;
  readonly icon: unknown;
  readonly tone: string;
  readonly iconClass: string;
}> = [
  { state: 'none', icon: GitBranch, tone: 'neutral', iconClass: '' },
  {
    state: 'draft',
    icon: GitPullRequestDraft,
    tone: 'draft',
    iconClass: 'text-draft',
  },
  { state: 'open', icon: GitPullRequest, tone: 'success', iconClass: 'text-success' },
  { state: 'approved', icon: GitPullRequest, tone: 'success', iconClass: 'text-success' },
  {
    state: 'queued',
    icon: GitPullRequestArrow,
    tone: 'warning',
    iconClass: 'text-warning',
  },
  { state: 'merged', icon: GitMerge, tone: 'merged', iconClass: 'text-merged' },
  {
    state: 'closed',
    icon: GitPullRequestClosed,
    tone: 'danger',
    iconClass: 'text-danger',
  },
];

describe('pullRequestStateToneOf', () => {
  it.each(CASES)(
    'draws $state with its GitHub icon and tone',
    ({ state, icon, tone, iconClass }) => {
      const mark = pullRequestStateToneOf({ state });
      expect(mark.icon).toBe(icon);
      expect(mark.tone).toBe(tone);
      expect(mark.iconClass).toBe(iconClass);
    },
  );
});
