import type { ReactNode } from 'react';
import { ChevronDown } from '@goodboy/ui/icons';
import { Button, ICON_SIZE } from '@goodboy/ui';
import { REVIEW_SOURCE_CAPABILITIES } from '@goodboy/core/review-source';
import type { PullRequestHost, PullRequestState } from '@goodboy/types';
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
  if (pr.baseBranch === '') {
    return null;
  }
  if (ownPlace === null || !REVIEW_SOURCE_CAPABILITIES[host].canChangeTarget) {
    return <span className="truncate">into {pr.baseBranch}</span>;
  }
  return (
    <RequestTargetSelect
      key={`${ownPlace.mountId}:${pr.number}`}
      {...ownPlace}
      prNumber={pr.number}
      target={pr.baseBranch}
      ownBranch={pr.headBranch}
    />
  );
};
