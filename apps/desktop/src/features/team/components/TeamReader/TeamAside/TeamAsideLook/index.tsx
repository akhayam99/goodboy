import type { TeamThreadKey, WorkspaceId } from '@goodboy/types';
import { NAMES } from '../../../../../../shared/utils/names';
import { formatDuration } from '../../../../../../shared/utils/time/formatDuration';
import type { BugLook } from '../../../../bug/bugLookTypes';
import { readBugInCode } from '../../../../bug/readBugInCode';
import { retryThreadLook } from '../../../../bug/retryThreadLook';
import { stopThreadLook } from '../../../../bug/stopThreadLook';
import type { TeamChatTurn } from '../../../../work/teamChatTypes';
import { TeamAsideRead } from '../TeamAsideRead';
import type { TeamSheet } from '../teamSheetTypes';
import { LookAccount } from './LookAccount';
import { LookFinding } from './LookFinding';
import { LookNext } from './LookNext';
import { LookRunning } from './LookRunning';
import { LookFailed } from './LookFailed';

type SheetParams = {
  readonly sheet: TeamSheet;
  readonly turnId: string;
};

type Props = {
  readonly workspaceId: WorkspaceId;
  readonly thread: TeamThreadKey;
  readonly turn: TeamChatTurn;
  readonly look: BugLook;
  readonly isPublic: boolean;
  readonly canDraft: boolean;
  readonly canStart: boolean;
  readonly canOpenSheet: boolean;
  readonly onLook: () => void;
  readonly onSheet: (params: SheetParams) => void;
  readonly onDraft: () => void;
};

export const TeamAsideLook = ({
  workspaceId,
  thread,
  turn,
  look,
  isPublic,
  canDraft,
  canStart,
  canOpenSheet,
  onLook,
  onSheet,
  onDraft,
}: Props) => {
  const { account, finding, stage, tookMs } = look;
  const place = { workspaceId, ...thread, turnId: turn.id };
  const isOffered = turn.status === 'done' && stage === 'offered';
  const isFailed = turn.status === 'failed';
  const isDone = turn.status === 'done' && finding !== null;
  return (
    <li data-aside-turn={turn.id} className="flex min-w-0 flex-col gap-tight">
      {isDone ? null : (
        <span className="min-w-0 max-w-[85%] self-end break-words rounded-lg bg-fill px-3 py-tight text-ui text-foreground">
          {turn.question}
        </span>
      )}
      {turn.status === 'running' ? (
        <LookRunning
          turn={turn}
          look={look}
          isPublic={isPublic}
          onStop={() => void stopThreadLook(place)}
        />
      ) : null}
      {isOffered && account !== null ? (
        <LookAccount
          account={account}
          hold={look.hold}
          error={null}
          label="Check in your code"
          isDisabled={!canStart}
          onStart={() => void readBugInCode(place)}
        />
      ) : null}
      {isFailed && account !== null ? (
        <LookAccount
          account={account}
          hold={look.hold}
          error={turn.error}
          label={NAMES.retry}
          isDisabled={!canStart}
          onStart={() => void retryThreadLook(place)}
        />
      ) : null}
      {isFailed && account === null ? (
        <LookFailed error={turn.error} isDisabled={!canStart} onRetry={onLook} />
      ) : null}
      {isDone && finding !== null ? (
        <LookFinding workspaceId={workspaceId} finding={finding} account={account} />
      ) : null}
      {turn.status === 'running' || turn.sources.length === 0 ? null : (
        <TeamAsideRead
          workspaceId={workspaceId}
          turn={turn}
          took={isDone ? formatDuration({ durationMs: tookMs }) : null}
        />
      )}
      {isDone ? (
        <LookNext
          workspaceId={workspaceId}
          look={look}
          canDraft={canDraft}
          canOpenSheet={canOpenSheet}
          onSheet={({ sheet }) => onSheet({ sheet, turnId: turn.id })}
          onDraft={onDraft}
        />
      ) : null}
    </li>
  );
};
