import { Button, ICON_SIZE, Tooltip, TruncatedText } from '@goodboy/ui';
import { Pencil } from '@goodboy/ui/icons';
import type { AgentId, SessionId } from '@goodboy/types';
import { NAMES } from '../../../../shared/utils/names';
import { useAppStore } from '../../../../store';
import { actionIntentOf } from '../../../actions/actionIntentOf';
import { branchTabPlaceOf } from '../../../branch/branchTabPlaceOf';
import { leadEditPathOf } from './leadEditPathOf';
import { useUndoLeadEdit, type LeadEditView } from './useUndoLeadEdit';

type Props = {
  readonly item: LeadEditView;
  readonly sessionId: SessionId | null;
  readonly agentId: AgentId | null;
};

const SHORT_SHA_LENGTH = 7;

const STATE_WORD = {
  applied: 'Committed',
  pushed: 'Pushed',
  undone: 'Undone',
} as const;

export const LeadEditCard = ({ item, sessionId, agentId }: Props) => {
  const { isUndoing, undo } = useUndoLeadEdit();
  const navigate = useAppStore((state) => state.navigate);
  const isApplied = item.state === 'applied';
  const canUndo = isApplied && sessionId !== null && agentId !== null;
  const stateWord = STATE_WORD[item.state];
  const openChanges = () => {
    if (sessionId === null) {
      return;
    }
    navigate({ to: branchTabPlaceOf({ sessionId, mountId: item.mountId, tab: 'files' }) });
  };
  const path = leadEditPathOf({ files: item.files });
  const verb = item.state === 'undone' ? 'Undone' : 'Edited';
  const detail = `${item.sha.slice(0, SHORT_SHA_LENGTH)} ${stateWord}: ${item.summary} on ${item.branch}`;
  return (
    <div
      data-testid="lead-edit-card"
      data-lead-edit=""
      className="flex min-w-0 flex-wrap items-center gap-x-tight gap-y-1 text-meta text-muted-foreground"
    >
      <span className="flex min-w-0 flex-1 basis-48 items-center gap-tight">
        <Pencil size={ICON_SIZE.row} aria-hidden className="shrink-0" />
        <Tooltip content={detail}>
          <span data-lead-edit-name="" className="shrink-0 text-ui text-foreground">
            {`${verb} ${path.name}`}
          </span>
        </Tooltip>
        {path.folder === '' ? null : (
          <TruncatedText
            data-lead-edit-folder=""
            className="min-w-0 flex-1 text-faint-foreground"
            tooltip={path.full}
          >
            {path.folder}
          </TruncatedText>
        )}
      </span>
      <span className="flex flex-1 shrink-0 items-center justify-end gap-tight">
        {item.state === 'pushed' ? <span className="shrink-0">Pushed</span> : null}
        <span data-diff-stat="" className="flex shrink-0 gap-1 tabular-nums">
          <span className="text-success">{`+${path.added}`}</span>
          <span className="text-danger">{`-${path.removed}`}</span>
        </span>
        <span data-lead-edit-actions="" className="flex shrink-0 items-center gap-1">
          {canUndo ? (
            <Button
              variant="ghost"
              size="sm"
              intent={actionIntentOf({ verb: 'undo edit' })}
              isBusy={isUndoing}
              busyLabel="Undoing"
              onClick={() => void undo({ sessionId, agentId, edit: item })}
            >
              Undo edit
            </Button>
          ) : null}
          {item.state !== 'undone' && sessionId !== null ? (
            <Button
              variant="ghost"
              size="sm"
              intent={actionIntentOf({ verb: NAMES.openInChanges })}
              onClick={openChanges}
            >
              {NAMES.openInChanges}
            </Button>
          ) : null}
        </span>
      </span>
    </div>
  );
};
