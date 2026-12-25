import { Avatar, Button, cn } from '@goodboy/ui';
import type { PullRequestReviewer } from '@goodboy/types';
import { PROPERTY_ROW } from './propertyRow';
import { REVIEWER_STATE_TEXT } from './reviewerStateTone';
import { REVIEWER_STATE_WORD } from './reviewerStateWord';

const SHORT_CHANGES = 'Changes';

type AskParams = {
  readonly login: string;
};

type AskAgain = {
  readonly isBusy: boolean;
  readonly onAsk: (params: AskParams) => void;
};

type AnsweredParams = {
  readonly reviewer: PullRequestReviewer;
};

const hasOpenAnswer = ({ reviewer }: AnsweredParams): boolean =>
  reviewer.state !== 'pending' && reviewer.state !== 'approved';

type Props = {
  readonly people: ReadonlyArray<PullRequestReviewer>;
  readonly askAgain?: AskAgain | null;
};

export const ReviewerRows = ({ people, askAgain = null }: Props) => (
  <ul className="flex min-w-0 flex-col">
    {people.map((reviewer) => {
      const canAsk = askAgain !== null && hasOpenAnswer({ reviewer });
      return (
        <li
          key={reviewer.person.login}
          data-reviewer-state={reviewer.state}
          className={PROPERTY_ROW}
        >
          <Avatar url={reviewer.person.avatarUrl} alt={reviewer.person.login} size="sm" />
          <span className="min-w-0 flex-1 truncate text-foreground">{reviewer.person.login}</span>
          <span className={cn('shrink-0 text-meta', REVIEWER_STATE_TEXT[reviewer.state])}>
            {canAsk && reviewer.state === 'changes_requested'
              ? SHORT_CHANGES
              : REVIEWER_STATE_WORD[reviewer.state]}
          </span>
          {canAsk && (
            <Button
              size="xs"
              variant="ghost"
              aria-label={`Ask ${reviewer.person.login} again`}
              disabled={askAgain.isBusy}
              onClick={() => askAgain.onAsk({ login: reviewer.person.login })}
            >
              Ask again
            </Button>
          )}
        </li>
      );
    })}
  </ul>
);
