import { Button, Skeleton, StatusDot } from '@goodboy/ui';
import { brandId, type MountId, type SessionId } from '@goodboy/types';
import { openLink } from '../../../open/openLink';
import { OverlapCard } from '../../../overlap/OverlapCard';
import type { BranchRow } from '../../central/board/branchRowOf';
import type { BranchEntry } from '../../central/branches/branchStoryOf';
import { branchReadOf } from './branchReadOf';

type Props = {
  readonly sessionId: SessionId;
  readonly entry: BranchEntry;
  readonly words: BranchRow;
  readonly closedWord: string | null;
};

export const NOT_READ = 'Not read';

const SEPARATOR = ' · ';

export const BranchRowState = ({ sessionId, entry, words, closedWord }: Props) => {
  const { request } = entry.fact;
  const read = branchReadOf({ entry });
  const tone = closedWord === null && read === 'read' ? words.word.tone : 'neutral';
  return (
    <span data-branch-state="" className="flex min-w-0 items-center gap-tight tabular-nums">
      {tone === 'neutral' ? null : <StatusDot tone={tone} size="sm" />}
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
            word={{ word: words.word.word, tone: 'neutral' }}
            facts={words.hoverFacts}
          />
        )}
      </span>
    </span>
  );
};
