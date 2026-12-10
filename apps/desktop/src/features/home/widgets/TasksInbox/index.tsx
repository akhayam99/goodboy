import { Button } from '@goodboy/ui';
import { EMPTY_ARRAY, useAppStore } from '../../../../store';
import { CONCEPT_ICONS } from '../../../../shared/components/conceptIcons';
import { INBOX_PROVIDERS } from '../../../inbox/types';
import { openInboxStudio } from '../../../inbox/openInboxStudio';
import { openConnections } from '../../openConnections';
import { HOME_WIDGETS, type WidgetSize } from '../../grid/homeWidgets';
import type { HomeFacts } from '../../hooks/useHomeFacts';
import { badgeCountOf } from '../../reads/badgeCountOf';
import { tasksFactsOf } from '../../reads/tasksFactsOf';
import { EmptyLine } from '../../WidgetCard/EmptyLine';
import { HeroNumber } from '../../WidgetCard/HeroNumber';
import { WidgetCard } from '../../WidgetCard';
import { WidgetSkeleton } from '../../WidgetCard/WidgetSkeleton';
import { TaskRowsBody } from './TaskRowsBody';

type Props = {
  readonly facts: HomeFacts;
  readonly size: WidgetSize;
};

export const TasksInbox = ({ facts, size }: Props) => {
  const workspaceId = facts.workspaceId;
  const newKeys = useAppStore((state) => state.taskNewKeys[workspaceId] ?? EMPTY_ARRAY);
  const bindings = useAppStore((state) => state.workspaceIntegrations[workspaceId] ?? EMPTY_ARRAY);
  const connected = INBOX_PROVIDERS.filter((provider) =>
    bindings.some((binding) => binding.provider === provider),
  );
  const tasks = tasksFactsOf({ newKeys, connected });
  return (
    <WidgetCard
      id="tasksInbox"
      title={HOME_WIDGETS.tasksInbox.title}
      icon={CONCEPT_ICONS.inbox}
      count={badgeCountOf({ count: tasks.newCount, size, isLoading: facts.isLoading })}
      tone="info"
      footer={
        size !== 'S' && connected.length > 0 ? (
          <Button
            size="xs"
            variant="quiet"
            isFlush
            onClick={() => openInboxStudio({ focus: {}, workspaceId })}
          >
            Open Tasks
          </Button>
        ) : undefined
      }
    >
      {facts.isLoading ? (
        <WidgetSkeleton label="Loading tasks" />
      ) : connected.length === 0 ? (
        <EmptyLine
          text="No tracker connected."
          action={
            <Button size="xs" variant="quiet" isFlush onClick={openConnections}>
              Connect a tracker
            </Button>
          }
        />
      ) : size === 'S' ? (
        <HeroNumber value={String(tasks.newCount)} unit="new" />
      ) : (
        <TaskRowsBody workspaceId={workspaceId} size={size} />
      )}
    </WidgetCard>
  );
};
