import { CircleHelp, Undo2 } from '@goodboy/ui/icons';
import { ICON_SIZE } from '@goodboy/ui';
import type { WorkspaceId } from '@goodboy/types';
import { EMPTY_ARRAY, useAppStore } from '../../store';
import { openDestination } from '../../shared/navigation/openDestination';
import { IntegrationGlyph } from '../../shared/components/IntegrationGlyph';
import { integrationLabel } from '../../shared/utils/integrationLabel';
import { openInboxStudio } from '../inbox/openInboxStudio';
import { SessionKickoff } from '../session/startSurfaces';
import { HomeBlock } from './HomeBlock';
import { HomeRow } from './HomeRow';
import type { WhereYouWere } from './model/whereYouWereOf';

type Props = {
  readonly workspaceId: WorkspaceId;
  readonly where: WhereYouWere | null;
};

const TASK_LIMIT = 2;

export const StartNext = ({ workspaceId, where }: Props) => {
  const navigate = useAppStore((state) => state.navigate);
  const tasks = useAppStore((state) => state.taskNewRows[workspaceId] ?? EMPTY_ARRAY);
  return (
    <HomeBlock
      label="Start the next thing"
      aside={
        <ul aria-label="Or go on with" className="flex min-w-0 flex-col">
          {where === null ? null : (
            <HomeRow
              lead={<Undo2 size={ICON_SIZE.row} aria-hidden className="text-muted-foreground" />}
              title={where.title}
              meta={where.page === null ? 'You were here' : `You were on ${where.page}`}
              label={`Go back to ${where.title}`}
              onOpen={() => navigate({ to: where.place })}
            />
          )}
          {tasks
            .filter((task) => !task.isError)
            .slice(0, TASK_LIMIT)
            .map((task) => (
              <HomeRow
                key={task.key}
                lead={<IntegrationGlyph provider={task.provider} size={ICON_SIZE.row} />}
                title={task.title}
                meta={`${task.identifier}, new in ${integrationLabel({ provider: task.provider })}`}
                label={`Open ${task.identifier}, ${task.title}`}
                onOpen={() =>
                  openInboxStudio({ focus: { provider: task.provider, recordKey: task.key } })
                }
              />
            ))}
          <HomeRow
            lead={<CircleHelp size={ICON_SIZE.row} aria-hidden className="text-muted-foreground" />}
            title="Ask about the code"
            meta="In Chat. It changes nothing"
            label="Ask about the code in Chat"
            onOpen={() => openDestination({ id: 'chat' })}
          />
        </ul>
      }
    >
      <SessionKickoff key={workspaceId} workspaceId={workspaceId} />
    </HomeBlock>
  );
};
