import { Button, ICON_SIZE } from '@goodboy/ui';
import { Pencil } from '@goodboy/ui/icons';
import type { AgentId, SessionId } from '@goodboy/types';
import { NAMES } from '../../../shared/utils/names';
import { useAppStore } from '../../../store';
import { actionIntentOf } from '../../actions/actionIntentOf';
import { branchTabPlaceOf } from '../../branch/branchTabPlaceOf';
import { TranscriptRowHeader } from '../../chat/components/TranscriptRowHeader';
import { leadEditLineOf } from './leadEditLineOf';
import { useUndoLeadEdit, type LeadEditView } from './useUndoLeadEdit';

type Props = {
  readonly item: LeadEditView;
  readonly sessionId: SessionId | null;
  readonly agentId: AgentId | null;
};

const SHORT_SHA_LENGTH = 7;

type StateParams = {
  readonly isApplied: boolean;
  readonly isPushed: boolean;
};

const stateWordOf = ({ isApplied, isPushed }: StateParams): string => {
  if (!isApplied) {
    return 'Undone';
  }
  return isPushed ? 'Pushed' : 'Committed';
};

export const LeadEditCard = ({ item, sessionId, agentId }: Props) => {
  const { isUndoing, isPushed, undo } = useUndoLeadEdit();
  const navigate = useAppStore((state) => state.navigate);
  const isApplied = item.state === 'applied';
  const canUndo = isApplied && !isPushed && sessionId !== null && agentId !== null;
  const stateWord = stateWordOf({ isApplied, isPushed });
  const openChanges = () => {
    if (sessionId === null) {
      return;
    }
    navigate({ to: branchTabPlaceOf({ sessionId, mountId: item.mountId, tab: 'files' }) });
  };
  return (
    <TranscriptRowHeader
      tone="neutral"
      icon={<Pencil size={ICON_SIZE.row} aria-hidden />}
      eyebrow="Edit"
      preview={isApplied ? item.summary : `Undone: ${item.summary}`}
      data-testid="lead-edit-card"
      meta={
        <span className="flex items-center gap-2">
          <span>{`${item.sha.slice(0, SHORT_SHA_LENGTH)} ${stateWord}`}</span>
          <span>
            {isApplied
              ? `${leadEditLineOf({ files: item.files })} on ${item.branch}`
              : 'The commit was reverted. Nothing was pushed.'}
          </span>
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
          {isApplied && sessionId !== null ? (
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
      }
    />
  );
};
