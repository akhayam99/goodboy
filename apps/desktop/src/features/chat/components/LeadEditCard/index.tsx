import { Button, ICON_SIZE } from '@goodboy/ui';
import { Pencil } from '@goodboy/ui/icons';
import type { AgentId, SessionId } from '@goodboy/types';
import { NAMES } from '../../../../shared/utils/names';
import { useAppStore } from '../../../../store';
import { actionIntentOf } from '../../../actions/actionIntentOf';
import { branchTabPlaceOf } from '../../../branch/branchTabPlaceOf';
import { TranscriptRowHeader } from '../TranscriptRowHeader';
import { leadEditLineOf } from '../../../auto/chat/leadEditLineOf';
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
  return (
    <TranscriptRowHeader
      tone="neutral"
      icon={<Pencil size={ICON_SIZE.row} aria-hidden />}
      eyebrow="Edit"
      preview={item.state === 'undone' ? `Undone: ${item.summary}` : item.summary}
      data-testid="lead-edit-card"
      meta={
        <span className="flex items-center gap-2">
          <span>{`${item.sha.slice(0, SHORT_SHA_LENGTH)} ${stateWord}`}</span>
          <span>
            {item.state === 'undone'
              ? 'The commit was reverted. Nothing was pushed.'
              : `${leadEditLineOf({ files: item.files })} on ${item.branch}`}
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
      }
    />
  );
};
