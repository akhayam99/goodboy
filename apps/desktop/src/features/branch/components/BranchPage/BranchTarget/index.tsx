import type { ReactNode } from 'react';
import { ChevronDown } from '@goodboy/ui/icons';
import { Button, ICON_SIZE } from '@goodboy/ui';
import { REVIEW_SOURCE_CAPABILITIES } from '@goodboy/core/review-source';
import type { PullRequestHost, PullRequestState } from '@goodboy/types';
import { pullRequestLineOf } from '../../../pullRequestLineOf';
import { RequestTargetSelect, type RequestPlace } from './RequestTargetSelect';

type Props = {
  readonly pr: PullRequestState | null;
  readonly host: PullRequestHost;
  readonly base: string;
  readonly startLine: ReactNode;
  readonly ownPlace: RequestPlace | null;
  readonly onChangeBase: (() => void) | null;
};

const LINE = 'flex min-w-0 items-center gap-1';

export const BranchTarget = ({ pr, host, base, startLine, ownPlace, onChangeBase }: Props) => {
  if (pr === null) {
    return onChangeBase === null ? (
      startLine
    ) : (
      <span className={LINE}>
        <span className="truncate">{startLine}</span>
        <Button
          size="xs"
          variant="ghost"
          aria-label={`Change base branch, now ${base}`}
          onClick={onChangeBase}
        >
          into {base}
          <ChevronDown size={ICON_SIZE.row} aria-hidden />
        </Button>
      </span>
    );
  }
  const canChange = pr.baseBranch !== '' && REVIEW_SOURCE_CAPABILITIES[host].canChangeTarget;
  if (ownPlace === null || !canChange) {
    return pullRequestLineOf({ pr, host });
  }
  return (
    <span className={LINE}>
      <span className="shrink-0">{pullRequestLineOf({ pr: { ...pr, baseBranch: '' }, host })}</span>
      <RequestTargetSelect
        key={`${ownPlace.mountId}:${pr.number}`}
        {...ownPlace}
        prNumber={pr.number}
        target={pr.baseBranch}
        ownBranch={pr.headBranch}
      />
    </span>
  );
};
