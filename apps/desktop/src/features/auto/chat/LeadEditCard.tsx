import { Button, ICON_SIZE } from '@goodboy/ui';
import { Pencil } from '@goodboy/ui/icons';
import type { AgentId, SessionId } from '@goodboy/types';
import { actionIntentOf } from '../../actions/actionIntentOf';
import { TranscriptRowHeader } from '../../chat/components/TranscriptRowHeader';
import { leadEditLineOf } from './leadEditLineOf';
import { useUndoLeadEdit, type LeadEditView } from './useUndoLeadEdit';

type Props = {
  readonly item: LeadEditView;
  readonly sessionId: SessionId | null;
  readonly agentId: AgentId | null;
};

export const LeadEditCard = ({ item, sessionId, agentId }: Props) => {
  const { isUndoing, undo } = useUndoLeadEdit();
  const isApplied = item.state === 'applied';
  const canUndo = isApplied && sessionId !== null && agentId !== null;
  return (
    <TranscriptRowHeader
      tone="neutral"
      icon={<Pencil size={ICON_SIZE.row} aria-hidden />}
      eyebrow="Edit"
      preview={isApplied ? item.summary : `Undone: ${item.summary}`}
      data-testid="lead-edit-card"
      meta={
        <span className="flex items-center gap-2">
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
        </span>
      }
    />
  );
};
