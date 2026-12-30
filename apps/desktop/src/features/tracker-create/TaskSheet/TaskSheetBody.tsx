import { Button, ScrollFade, useEscapeLayer } from '@goodboy/ui';
import { focusedElement } from '../../../shared/utils/focusedElement';
import { actionButtonLookOf } from '../../actions/actionButtonLookOf';
import { useTaskSheet } from '../hooks/useTaskSheet';
import { TASK_HOST_COPY } from '../TASK_HOST_COPY';
import type { TaskMadeParams, TaskShareParams, TaskSource } from '../trackerCreateTypes';
import { TaskEnding } from './TaskEnding';
import { TaskKnown } from './TaskKnown';
import { TaskMade } from './TaskMade';
import { TaskNoHost } from './TaskNoHost';
import { ReadFailed } from '../../../shared/components/ReadFailed';
import { TaskTroubleNotice } from './TaskTroubleNotice';
import { TaskWhere } from './TaskWhere';
import { TaskWords } from './TaskWords';

type Props = {
  readonly source: TaskSource;
  readonly onClose: () => void;
  readonly onMade: ((params: TaskMadeParams) => void) | null;
  readonly onShare: ((params: TaskShareParams) => void) | null;
};

export const TaskSheetBody = ({ source, onClose, onMade, onShare }: Props) => {
  const sheet = useTaskSheet({ source, onMade });
  const { where, isCreating } = sheet;
  useEscapeLayer(() => {
    if (isCreating || (sheet.made === null && sheet.words.isTyped)) {
      focusedElement()?.blur();
      return;
    }
    onClose();
  });
  const isUnsure =
    sheet.trouble?.result.kind === 'unsure' && sheet.trouble.host.id === where.host?.id;

  if (sheet.made !== null) {
    return <TaskMade task={sheet.made} onClose={onClose} onShare={onShare} />;
  }
  if (sheet.isHostListRead && sheet.hosts.length === 0) {
    return <TaskNoHost known={sheet.known} kind={source.kind} onClose={onClose} />;
  }
  return (
    <div className="flex w-full min-w-0 flex-col gap-default">
      <div className="flex min-w-0 flex-col gap-1">
        <ScrollFade className="max-h-[45vh]" viewportClassName="p-0.5" fadeFrom="elevated">
          <div className="flex min-w-0 flex-col gap-default">
            <TaskKnown known={sheet.known} kind={source.kind} />
            {sheet.isHostListFailed ? (
              <ReadFailed text="The connections couldn't be read." onRetry={sheet.retryHosts} />
            ) : null}
            <TaskWhere
              hosts={sheet.hosts}
              where={where}
              stop={sheet.stop}
              isCreating={isCreating}
            />
            <TaskWords
              words={sheet.words}
              quoteName={source.quoteName}
              stop={sheet.stop}
              isCreating={isCreating}
            />
          </div>
        </ScrollFade>
        <TaskEnding lines={sheet.ending} />
      </div>
      <TaskTroubleNotice sheet={sheet} workspaceId={source.workspaceId} />
      <div className="flex min-w-0 flex-wrap items-center justify-end gap-tight">
        <Button
          {...actionButtonLookOf({ verb: 'discard', variant: 'ghost' })}
          disabled={isCreating}
          onClick={onClose}
        >
          Discard
        </Button>
        {where.host === null ? null : (
          <Button
            {...actionButtonLookOf({ verb: 'create', variant: isUnsure ? 'secondary' : 'primary' })}
            className="min-w-0 max-w-full"
            isBusy={isCreating}
            busyLabel="Creating…"
            disabled={sheet.stop !== null}
            onClick={() => void sheet.create()}
          >
            <span className="min-w-0 truncate">
              {isUnsure ? 'Create again' : `Create in ${TASK_HOST_COPY[where.host.id].label}`}
            </span>
          </Button>
        )}
      </div>
    </div>
  );
};
