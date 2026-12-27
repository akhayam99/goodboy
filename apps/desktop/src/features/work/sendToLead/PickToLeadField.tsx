import { useMemo, useState } from 'react';
import { SquareDashedMousePointer } from '@goodboy/ui/icons';
import { Button, ICON_SIZE } from '@goodboy/ui';
import type { AutoTreeId, Session } from '@goodboy/types';
import type { StoredAttachment } from '../../attachments/pendingAttachment';
import { useAppStore } from '../../../store';
import { useLastWords } from '../../../shared/hooks/useLastWords';
import { DICTATION_TARGETS } from '../../../shared/dictation/dictationTargets';
import { AgentComposer } from '../../../shared/components/AgentComposer';
import { useAgentFiles } from '../../../shared/hooks/useAgentFiles';
import { NAMES } from '../../../shared/utils/names';
import { ComposerRoutingPicker } from '../../chat/ComposerRoutingPicker';
import { useTurnRouting } from '../../../shared/hooks/useTurnRouting';
import { toStoredAttachment } from '../../attachments/pendingAttachment';
import { useLeadChoice } from './hooks/useLeadChoice';
import type { LeadCandidate, LeadChoice, LeadItem } from './leadCandidatesOf';
import { startNewLead } from './startNewLead';
import { pickLeadKeyOf } from '../../browser/pickLeadKeyOf';
import { PICK_LEAD_COPY } from '../../browser/pickLeadCopy';
import { PickLeadTarget } from './PickLeadTarget';

type PickDeliverParams = {
  readonly attachments: ReadonlyArray<StoredAttachment>;
};

type AddParams = {
  readonly deliver: (params: PickDeliverParams) => Promise<void>;
};

export type LeadPick = {
  readonly head: string;
  readonly isAdding: boolean;
  readonly add: (params: AddParams) => void;
  readonly leave: () => void;
};

type Props = {
  readonly session: Session;
  readonly pick: LeadPick;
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

export const PickToLeadField = ({ session, pick }: Props) => {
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

  const lastWords = useLastWords<'send'>({
    text,
    targetKey: target?.treeId ?? sessionId,
    onSend: () => pick.add({ deliver }),
  });
  const send = (): void => lastWords.submit({ mode: 'send' });

  return (
    <AgentComposer
      dictationTarget={DICTATION_TARGETS.leadMessage}
      lastWords={lastWords}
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
          <span className="truncate">{pick.head}</span>
        </div>
      }
      footerStart={
        <PickLeadTarget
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
          <Button size="xs" isBusy={pick.isAdding} onClick={send}>
            {NAMES.send}
          </Button>
        </>
      }
    />
  );
};
