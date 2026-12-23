import { Button, inlineMarkdownText } from '@goodboy/ui';
import type { FileDiff } from '@goodboy/types';
import {
  PARTIAL_ACCEPTANCE,
  PARTIAL_REFUSAL,
} from '../../../../store/slices/resolve/acceptResolveQueueItem';
import { COMMENT_RESULT_COPY } from '../../commentOutcomeCopy';
import { RESOLVE_COMMENT_UNAVAILABLE } from '../../resolveQueueCopy';
import { sharedCandidateBlocker, type SharedCandidateMember } from '../../sharedCandidateThreadIds';
import { firstSentence } from '../ReviewFlow/firstSentence';
import { ProposedChange } from '../ReviewFlow/ProposedChange';

type Props = {
  readonly files: ReadonlyArray<FileDiff>;
  readonly isLoading: boolean;
  readonly error: string | null;
  readonly isOffTarget: boolean;
  readonly isFolded: boolean;
  readonly members: ReadonlyArray<SharedCandidateMember>;
  readonly onGoToComment?: ((target: CommentTarget) => void) | undefined;
};

export type CommentTarget = {
  readonly threadId: string;
};

type TitleParams = {
  readonly member: SharedCandidateMember;
};

const alsoFixedTitle = ({ member }: TitleParams): string =>
  member.title === null
    ? RESOLVE_COMMENT_UNAVAILABLE
    : firstSentence({ text: inlineMarkdownText({ text: member.title }) });

export const CommentResultChange = ({
  files,
  isLoading,
  error,
  isOffTarget,
  isFolded,
  members,
  onGoToComment,
}: Props) => {
  const blocker = sharedCandidateBlocker({ members });
  return (
    <>
      <ProposedChange
        files={files}
        isLoading={isLoading}
        error={error}
        isOffTarget={isOffTarget}
        isFolded={isFolded}
      />
      {members.length > 0 && !isFolded && (
        <ul
          aria-label={COMMENT_RESULT_COPY.alsoFixes}
          className="flex min-w-0 flex-col gap-1 text-meta text-muted-foreground"
        >
          {members.map((member) => (
            <li key={member.threadId} className="flex min-w-0 list-none items-baseline gap-1">
              <span className="shrink-0">{COMMENT_RESULT_COPY.alsoFixes}</span>
              {onGoToComment === undefined ? (
                <span className="min-w-0 truncate text-foreground">
                  {alsoFixedTitle({ member })}
                </span>
              ) : (
                <Button
                  variant="quiet"
                  size="xs"
                  className="min-w-0"
                  onClick={() => onGoToComment({ threadId: member.threadId })}
                >
                  <span className="min-w-0 truncate">{alsoFixedTitle({ member })}</span>
                </Button>
              )}
            </li>
          ))}
        </ul>
      )}
      {blocker !== null && !isFolded && (
        <p className="text-meta text-warning">
          {blocker === 'deferred' ? PARTIAL_ACCEPTANCE : PARTIAL_REFUSAL}
        </p>
      )}
    </>
  );
};
