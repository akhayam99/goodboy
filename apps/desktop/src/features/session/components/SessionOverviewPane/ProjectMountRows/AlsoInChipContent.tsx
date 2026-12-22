import { Chip, StatusDot, Tooltip } from '@goodboy/ui';
import type { Session } from '@goodboy/types';
import { useAppStore, useSessionStageInfo } from '../../../../../store';
import { sessionPlace } from '../../../../../store/slices/navigation/place';
import { describeSessionStage } from '../../../session-stage';
import { plainText } from '../../../../../shared/utils/plainText';
import { sessionTitle } from '../../../../../shared/utils/sessionTitle';

type Props = {
  readonly session: Session;
  readonly projectNames: ReadonlyArray<string>;
};

export const AlsoInChipContent = ({ session, projectNames }: Props) => {
  const stage = useSessionStageInfo(session);
  const presentation = describeSessionStage(stage);
  const navigate = useAppStore((state) => state.navigate);
  const title = plainText({ text: sessionTitle({ session }) });
  const projects = projectNames.length > 1 ? projectNames.join(', ') : null;

  return (
    <Tooltip content={projects === null ? `Also in ${title}` : `Also in ${title}: ${projects}`}>
      <Chip
        as="button"
        tone="neutral"
        kind="reference"
        onClick={() => navigate({ to: sessionPlace({ sessionId: session.id }) })}
        className="min-w-0 shrink gap-tight hover:bg-hover hover:text-foreground"
        label={
          <span className="flex min-w-0 items-center gap-tight">
            <span className="shrink-0 text-faint-foreground">Also in</span>
            <StatusDot tone={presentation.tone} size="sm" />
            <span className="min-w-0 truncate">{title}</span>
            {projects === null ? null : (
              <span className="min-w-0 shrink-[2] truncate text-faint-foreground">{projects}</span>
            )}
          </span>
        }
      />
    </Tooltip>
  );
};
