import { Button } from '@goodboy/ui';
import { AgentComposer } from '../../../../shared/components/AgentComposer';
import type { AgentFiles } from '../../../../shared/hooks/useAgentFiles';

type Props = {
  readonly reason: string;
  readonly files: AgentFiles;
  readonly isBusy: boolean;
  readonly isDenying: boolean;
  readonly onReasonChange: (reason: string) => void;
  readonly onCancel: () => void;
  readonly onDeny: () => void;
};

export const DenyReasonPanel = ({
  reason,
  files,
  isBusy,
  isDenying,
  onReasonChange,
  onCancel,
  onDeny,
}: Props) => (
  <div className="flex flex-col gap-tight p-default">
    <AgentComposer
      kind="document"
      label="Why you deny it"
      text={reason}
      onTextChange={onReasonChange}
      attach="files"
      files={files}
      placeholder="Say why, so it doesn't try again this way"
      minRows={2}
      maxRows={4}
      className="w-full bg-elevated"
      textClassName="text-meta"
    />
    <div className="flex justify-end gap-tight">
      <Button variant="ghost" size="sm" disabled={isBusy} onClick={onCancel}>
        Cancel
      </Button>
      <Button
        variant="ghost-danger"
        size="sm"
        disabled={isBusy}
        isBusy={isDenying}
        onClick={onDeny}
      >
        Deny
      </Button>
    </div>
  </div>
);
