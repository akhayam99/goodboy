import { Button } from '@goodboy/ui';
import type { AgentId, Session } from '@goodboy/types';
import { AgentComposer } from '../../../../shared/components/AgentComposer';
import { ComposerRoutingPicker } from '../../ComposerRoutingPicker';
import { useTurnRouting } from '../../../../shared/hooks/useTurnRouting';
import { TRANSCRIPT_DRAWER_COPY } from './transcriptDrawerCopy';
import { useTranscriptReply } from './useTranscriptReply';

type Props = {
  readonly session: Session;
  readonly agentId: AgentId;
  readonly name: string;
};

export const TranscriptReplyField = ({ session, agentId, name }: Props) => {
  const routing = useTurnRouting({ session, agentId });
  const { draft, setDraft, isSending, send, files } = useTranscriptReply({
    sessionId: session.id,
    agentId,
    override: routing.allowOverride ? routing.routingOverride : undefined,
  });
  return (
    <AgentComposer
      label={TRANSCRIPT_DRAWER_COPY.replyLabel({ name })}
      placeholder={TRANSCRIPT_DRAWER_COPY.replyPlaceholder({ name })}
      text={draft}
      onTextChange={(next) => setDraft({ next })}
      onSubmit={() => void send()}
      attach="files"
      files={files}
      isDisabled={isSending}
      isAutoFocused={draft !== ''}
      minRows={2}
      maxRows={8}
      textClassName="text-body"
      model={<ComposerRoutingPicker routing={routing} isKeyed={false} />}
      actions={
        <Button size="sm" onClick={() => void send()} disabled={draft.trim() === '' || isSending}>
          {TRANSCRIPT_DRAWER_COPY.send}
        </Button>
      }
    />
  );
};
