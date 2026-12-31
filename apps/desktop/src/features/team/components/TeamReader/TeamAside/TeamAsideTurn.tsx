import type { WorkspaceId } from '@goodboy/types';
import { Button, FieldError } from '@goodboy/ui';
import { useId } from 'react';
import { DockCheck } from '../../../../../shared/dock/DockCheck';
import { NAMES } from '../../../../../shared/utils/names';
import { actionIntentOf } from '../../../../actions/actionIntentOf';
import type { TeamChatTurn } from '../../../work/teamChatTypes';
import { TeamAsideAnswer } from './TeamAsideAnswer';
import { TeamAsideRead } from './TeamAsideRead';

type Props = {
  readonly workspaceId: WorkspaceId;
  readonly turn: TeamChatTurn;
  readonly canDraft: boolean;
  readonly canRetry: boolean;
  readonly onRetry: () => void;
  readonly onStop: () => void;
  readonly onCheck: () => void;
  readonly onStopCheck: () => void;
  readonly onDraft: () => void;
};

const STOP_INTENT = actionIntentOf({ verb: NAMES.stop });

export const TeamAsideTurn = ({
  workspaceId,
  turn,
  canDraft,
  canRetry,
  onRetry,
  onStop,
  onCheck,
  onStopCheck,
  onDraft,
}: Props) => {
  const errorId = useId();
  return (
    <li data-aside-turn={turn.id} className="flex min-w-0 flex-col gap-tight">
      <span className="min-w-0 max-w-[85%] self-end whitespace-pre-line break-words rounded-lg bg-fill px-3 py-tight text-ui text-foreground">
        {turn.question}
      </span>
      {turn.status === 'running' ? (
        <div className="flex min-w-0 items-center justify-between gap-tight">
          <span role="status" className="min-w-0 break-words text-ui text-muted-foreground">
            {turn.reading}
          </span>
          <Button variant="ghost" size="sm" intent={STOP_INTENT} onClick={onStop}>
            {NAMES.stop}
          </Button>
        </div>
      ) : null}
      {turn.answer === null ? null : (
        <TeamAsideAnswer workspaceId={workspaceId} text={turn.answer} />
      )}
      {turn.status === 'failed' ? (
        <div className="flex min-w-0 items-center justify-between gap-tight">
          <FieldError id={errorId} error={turn.error} />
          <Button variant="ghost" size="sm" disabled={!canRetry} onClick={onRetry}>
            {NAMES.retry}
          </Button>
        </div>
      ) : null}
      {turn.status === 'running' || turn.sources.length === 0 ? null : (
        <TeamAsideRead workspaceId={workspaceId} turn={turn} />
      )}
      {turn.check === null ? null : (
        <DockCheck
          check={turn.check}
          foundView={<TeamAsideAnswer workspaceId={workspaceId} text={turn.check.found ?? ''} />}
          stopIntent={STOP_INTENT}
          onCheck={onCheck}
          onStop={onStopCheck}
        />
      )}
      {turn.status === 'done' && !turn.hasMeeting ? (
        <div className="flex min-w-0">
          <Button variant="secondary" size="xs" disabled={!canDraft} onClick={onDraft}>
            Draft a reply
          </Button>
        </div>
      ) : null}
    </li>
  );
};
