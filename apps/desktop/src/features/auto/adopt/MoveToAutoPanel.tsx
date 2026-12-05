import { useRef, useState } from 'react';
import { Button, FormActions, formatError } from '@goodboy/ui';
import type { Agent, SessionId } from '@goodboy/types';
import { agentPlace, useAppStore } from '../../../store';
import { AgentComposer } from '../../../shared/components/AgentComposer';
import { useAgentFiles } from '../../../shared/hooks/useAgentFiles';
import { toAttachmentInputs } from '../../attachments/pendingAttachment';
import { useShowToast } from '../../../shared/components/Toast/useShowToast';
import { detachFromAuto } from '../detachFromAuto';
import { moveToAuto } from '../moveToAuto';
import { useIsAutoReleased } from '../useIsAutoReleased';
import { NAMES } from '../../../shared/utils/names';

type Props = {
  readonly sessionId: SessionId;
  readonly agent: Agent;
  readonly onClose: () => void;
};

const PLACEHOLDER = 'Optional. Leave it empty and the Lead decides from the transcript.';
const UNDO_CONFLICT =
  'The Lead is working with it now. Use Take over from the Lead when its turn ends.';

export const MoveToAutoPanel = ({ sessionId, agent, onClose }: Props) => {
  const [instruction, setInstruction] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [isMoving, setIsMoving] = useState(false);
  const isMovingRef = useRef(false);
  const navigate = useAppStore((state) => state.navigate);
  const undoable = useAppStore((state) => state.undoable);
  const showToast = useShowToast();
  const isReleased = useIsAutoReleased();
  const files = useAgentFiles({
    attach: 'files',
    isEnabled: !isMoving,
    note: 'Files go to the Lead',
  });

  const submit = async (): Promise<void> => {
    if (isMovingRef.current) {
      return;
    }
    isMovingRef.current = true;
    setIsMoving(true);
    setError(null);
    try {
      const outcome = await moveToAuto({
        sessionId,
        agentId: agent.id,
        instruction,
        isReleased,
        attachments: await toAttachmentInputs(files.attachments),
      });
      if (outcome.kind === 'adopted' || outcome.kind === 'exists') {
        navigate({ to: agentPlace({ sessionId, agentId: outcome.autoAgentId }) });
        if (outcome.kind === 'adopted') {
          undoable({
            showToast,
            title: `The Lead took ${agent.name} from here`,
            message: 'The Lead reads its work and decides what comes next.',
            conflictMessage: UNDO_CONFLICT,
            undo: async () =>
              (
                await detachFromAuto({
                  getState: useAppStore.getState,
                  sessionId,
                  agentId: agent.id,
                })
              ).kind === 'detached',
          });
        }
        onClose();
        return;
      }
      setError(outcome.message);
    } catch (cause) {
      setError(formatError(cause));
    } finally {
      isMovingRef.current = false;
      setIsMoving(false);
    }
  };

  return (
    <div className="flex min-w-0 flex-col gap-3">
      <div className="flex flex-col gap-1">
        <span className="text-row text-foreground">What should the Lead do next?</span>
        <p className="text-meta text-muted-foreground">
          {agent.name} keeps its chat and its files. The Lead takes over from here and hands new
          work to new agents.
        </p>
      </div>
      <AgentComposer
        kind="document"
        label="What should the Lead do next?"
        text={instruction}
        onTextChange={setInstruction}
        attach="files"
        files={files}
        isDisabled={isMoving}
        placeholder={PLACEHOLDER}
        minRows={2}
        maxRows={6}
        textClassName="text-meta"
      />
      <FormActions error={error}>
        <Button
          variant="ghost"
          size="sm"
          className="text-muted-foreground"
          disabled={isMoving}
          onClick={onClose}
        >
          Cancel
        </Button>
        <Button
          variant="primary"
          size="sm"
          isBusy={isMoving}
          disabled={isMoving}
          onClick={() => void submit()}
        >
          {NAMES.sendToLead}
        </Button>
      </FormActions>
    </div>
  );
};
