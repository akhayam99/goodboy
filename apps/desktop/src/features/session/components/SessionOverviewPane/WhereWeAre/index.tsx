import type { Session } from '@goodboy/types';
import { TruncatedText } from '@goodboy/ui';
import { useNow } from '../../../../../shared/hooks/useNow';
import { formatAge } from '../../../../../shared/utils/time/formatAge';
import { useStanding } from '../../../hooks/useStanding';
import { GoalTeaser } from '../GoalTeaser';

type Props = {
  readonly session: Session;
};

const CLOCK_MS = 30_000;

export const WhereWeAre = ({ session }: Props) => {
  const standing = useStanding({ sessionId: session.id });
  const now = useNow(CLOCK_MS, standing !== null);
  const goal = <GoalTeaser session={session} isUnderStanding={standing !== null} />;
  if (standing === null) {
    return goal;
  }
  return (
    <div data-overview-standing="" className="flex min-w-0 flex-col gap-1">
      <div className="flex min-w-0 items-baseline justify-between gap-default">
        {standing.isWritten ? (
          <p className="min-w-0 text-pretty text-body text-foreground">{standing.text}</p>
        ) : (
          <TruncatedText as="p" isFocusable className="min-w-0 text-body text-foreground">
            {standing.text}
          </TruncatedText>
        )}
        {standing.at === null ? null : (
          <time
            dateTime={standing.at}
            className="shrink-0 text-meta tabular-nums text-faint-foreground"
          >
            {formatAge({ from: standing.at, now })}
          </time>
        )}
      </div>
      {goal}
    </div>
  );
};
