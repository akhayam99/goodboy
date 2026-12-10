import { Button, ICON_SIZE, TruncatedText } from '@goodboy/ui';
import { DiffStatText } from '../../../../shared/components/DiffStatText';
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
  const summary = item.state === 'undone' ? `Undone: ${item.summary}` : item.summary;
  return (
    <div data-testid="lead-edit-card" data-lead-edit="" className="flex min-w-0 flex-col gap-1">
      <div className="flex min-w-0 items-center gap-tight">
        <Pencil size={ICON_SIZE.row} aria-hidden className="shrink-0 text-muted-foreground" />
        <span className="flex min-w-0 flex-1 items-baseline gap-1">
          <span data-lead-edit-name="" className="shrink-0 text-ui text-foreground">
            {path.name}
          </span>
          {path.folder === '' ? null : (
            <TruncatedText
              data-lead-edit-folder=""
              className="min-w-0 flex-1 text-meta text-faint-foreground"
              tooltip={path.full}
            >
              {path.folder}
            </TruncatedText>
          )}
        </span>
        <span className="shrink-0 text-meta tabular-nums text-muted-foreground">
          <DiffStatText diff={{ additions: path.added, deletions: path.removed }} />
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
      </div>
      <div className="flex min-w-0 items-baseline gap-tight pl-6 text-meta text-muted-foreground">
        <span className="shrink-0">{`${item.sha.slice(0, SHORT_SHA_LENGTH)} ${stateWord}`}</span>
        <TruncatedText className="min-w-0 flex-1" tooltip={summary}>
          {summary}
        </TruncatedText>
        <TruncatedText className="max-w-1/3 shrink-0 text-faint-foreground" tooltip={item.branch}>
          {item.state === 'undone'
            ? 'The commit was reverted. Nothing was pushed.'
            : `on ${item.branch}`}
        </TruncatedText>
      </div>
    </div>
  );
};
