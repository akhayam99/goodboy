import { useMemo, useState } from 'react';
import { SquareDashedMousePointer } from '@goodboy/ui/icons';
import { Button, ICON_SIZE } from '@goodboy/ui';
import type { AutoTreeId, Session } from '@goodboy/types';
import { useAppStore } from '../../../../store';
import { AgentComposer } from '../../../../shared/components/AgentComposer';
import { useAgentFiles } from '../../../../shared/hooks/useAgentFiles';
import { NAMES } from '../../../../shared/utils/names';
import { ComposerRoutingPicker } from '../../../chat/components/ChatInput/parts/ComposerRoutingPicker';
import { useTurnRouting } from '../../../chat/components/ChatInput/hooks/useTurnRouting';
import { toStoredAttachment } from '../../../attachments/pendingAttachment';
import { useLeadChoice } from '../../../work/sendToLead/hooks/useLeadChoice';
import type {
  LeadCandidate,
  LeadChoice,
  LeadItem,
} from '../../../work/sendToLead/leadCandidatesOf';
import { startNewLead } from '../../../work/sendToLead/startNewLead';
import type { ElementPick, PickDeliverParams } from '../../hooks/useElementPick';
import { pickHeadOf } from '../../pickHeadOf';
import { pickLeadKeyOf } from '../../pickLeadKeyOf';
import { PICK_LEAD_COPY } from '../../pickLeadCopy';
import { BrowserPickTarget } from './BrowserPickTarget';

type Props = {
  readonly session: Session;
  readonly pick: ElementPick;
};

type CandidatesParams = {
  readonly choice: LeadChoice;
};

const candidatesOf = ({ choice }: CandidatesParams): ReadonlyArray<LeadCandidate> => {
  switch (choice.kind) {
    case 'one':
      return [choice.candidate];
    case 'pick':
      return choice.candidates;
    case 'none':
      return [];
    default: {
      const exhaustive: never = choice;
      return exhaustive;
    }
  }
};

export const BrowserPickField = ({ session, pick }: Props) => {
  const sessionId = session.id;
  const item = useMemo(
    (): LeadItem => ({
      sessionId,
      projectId: null,
      branch: null,
      holderAgentId: null,
      holdReason: '',
    }),
    [sessionId],
  );
  const { choice } = useLeadChoice({ sessionId, item });
  const candidates = candidatesOf({ choice });
  const [chosen, setChosen] = useState<AutoTreeId | null>(null);
  const target =
    candidates.find((candidate) => candidate.treeId === chosen) ?? candidates[0] ?? null;
  const routing = useTurnRouting({ session, agentId: target?.rootAgentId ?? null });
  const [text, setText] = useState('');
  const files = useAgentFiles({
    attach: 'files',
    note: PICK_LEAD_COPY.attachNote,
    isEnabled: !pick.isAdding,
  });

  const deliver = async ({ attachments }: PickDeliverParams): Promise<void> => {
    const own = await Promise.all(files.attachments.map(toStoredAttachment));
    const note = text.trim();
    const shared = {
      key: pickLeadKeyOf({ sessionId }),
      sessionId,
      text: note === '' ? PICK_LEAD_COPY.defaultAsk : note,
      note,
      threadId: null,
      mountId: null,
      branch: null,
      attachments: [...attachments, ...own],
    };
    if (target === null) {
      await startNewLead({ item: shared });
      return;
    }
    await useAppStore.getState().sendToLead({
      ...shared,
      candidate: target,
      ...(routing.allowOverride &&
        routing.routingOverride !== undefined && { override: routing.routingOverride }),
    });
  };

  const send = (): void => pick.add({ deliver });

  return (
    <AgentComposer
      kind="message"
      label={PICK_LEAD_COPY.label}
      placeholder={PICK_LEAD_COPY.placeholder}
      text={text}
      onTextChange={setText}
      onSubmit={send}
      attach="files"
      files={files}
      isSubmitBlocked={pick.isAdding}
      isAutoFocused
      minRows={2}
      maxRows={6}
      header={
        <div className="flex min-w-0 items-center gap-2 px-3 pt-2 text-code text-muted-foreground">
          <SquareDashedMousePointer size={ICON_SIZE.row} aria-hidden className="shrink-0" />
          <span className="truncate">{pickHeadOf({ picks: pick.picks })}</span>
        </div>
      }
      footerStart={
        <BrowserPickTarget
          candidates={candidates}
          target={target}
          onChoose={({ treeId }) => setChosen(treeId)}
        />
      }
      model={
        target === null ? undefined : (
          <ComposerRoutingPicker routing={routing} isKeyed={false} isEffortHidden />
        )
      }
      actions={
        <>
          <Button variant="ghost" size="xs" onClick={pick.leave}>
            Cancel
          </Button>
          <Button size="xs" disabled={pick.isAdding} onClick={send}>
            {NAMES.send}
          </Button>
        </>
      }
    />
  );
};
