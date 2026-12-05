import type { Session, SessionExternalTask } from '@goodboy/types';
import { Button, InlineMarkdown, TruncatedText } from '@goodboy/ui';
import { useAppStore } from '../../../../store';
import { sessionPlace } from '../../../../store/slices/navigation/place';
import { sessionRowTitle } from '../../../../shared/utils/sessionTitle';

type Props = {
  readonly session: Session;
};

const NO_TASKS: ReadonlyArray<SessionExternalTask> = [];

export const LeadSessionTitle = ({ session }: Props) => {
  const sessionId = session.id;
  const tasks = useAppStore((state) => state.sessionExternalTasks[sessionId] ?? NO_TASKS);
  const upTo = useAppStore((state) => state.upTo);
  const { keys, title } = sessionRowTitle({ session, tasks });
  return (
    <Button
      variant="quiet"
      size="xs"
      data-lead-session-title=""
      className="min-w-0 shrink-[4] px-1"
      onClick={() => upTo({ to: sessionPlace({ sessionId }) })}
    >
      <TruncatedText className="min-w-0 truncate">
        {keys.length === 0 ? null : `${keys.join(' ')} `}
        <InlineMarkdown text={title} />
      </TruncatedText>
    </Button>
  );
};
