import { Button, cn, ICON_SIZE, Skeleton } from '@goodboy/ui';
import { brandId, type MountId, type SessionId } from '@goodboy/types';
import { pullRequestStateToneOf } from '../../../branch/pullRequestStateToneOf';
import { openLink } from '../../../open/openLink';
import { OverlapCard } from '../../../overlap/OverlapCard';
import type { BranchRow } from '../../central/board/branchRowOf';
import type { BranchEntry } from '../../central/branches/branchStoryOf';
import { branchReadOf } from './branchReadOf';
import { requestStateOf } from './requestStateOf';

type Props = {
  readonly sessionId: SessionId;
  readonly entry: BranchEntry;
  readonly words: BranchRow;
  readonly closedWord: string | null;
  readonly isRunTold: boolean;
};

export const NOT_READ = 'Not read';

const SEPARATOR = ' · ';

export const BranchRowState = ({ sessionId, entry, words, closedWord, isRunTold }: Props) => {
  const { request } = entry.fact;
  const read = isRunTold ? 'read' : branchReadOf({ entry });
  const state = request === null ? 'none' : requestStateOf({ request });
  const mark = pullRequestStateToneOf({ state });
  return (
    <span data-branch-state="" className="flex min-w-0 items-center gap-tight tabular-nums">
      <mark.icon
        size={ICON_SIZE.notice}
        aria-hidden
        data-request-state={state}
        className={cn('shrink-0', mark.iconClass === '' ? 'text-faint-foreground' : mark.iconClass)}
      />
      <span className="flex min-w-0 items-baseline whitespace-pre">
        {request === null ? null : words.rung === 'settled' && request.url !== '' ? (
          <Button
            variant="quiet"
            size="xs"
            isFlush
            role="link"
            aria-label={`Open ${request.noun}${request.number}`}
            onClick={(event) => openLink({ url: request.url, sessionId, event })}
            className="shrink-0 font-normal"
          >
            {`${request.noun}${request.number}`}
          </Button>
        ) : (
          <span className="shrink-0">{`${request.noun}${request.number}`}</span>
        )}
        {request === null || (read === 'failed' && closedWord === null) ? null : (
          <span className="shrink-0">{SEPARATOR}</span>
        )}
        {closedWord !== null ? (
          <span className="min-w-0 truncate">{closedWord}</span>
        ) : read === 'reading' ? (
          <span role="status" aria-label="Reading the branch" className="inline-flex w-24">
            <Skeleton className="h-3 w-full" />
          </span>
        ) : read === 'failed' ? (
          request === null ? (
            <span className="min-w-0 truncate text-faint-foreground">{NOT_READ}</span>
          ) : null
        ) : (
          <OverlapCard
            mountId={brandId<MountId>({ value: entry.fact.mountId })}
            word={words.word}
            facts={words.hoverFacts}
          />
        )}
        {closedWord !== null || read !== 'read' || words.behind === null ? null : (
          <span data-branch-behind="" className="flex min-w-0 text-faint-foreground">
            <span className="shrink-0">{SEPARATOR}</span>
            <span className="min-w-0 truncate">{words.behind}</span>
          </span>
        )}
      </span>
    </span>
  );
};
