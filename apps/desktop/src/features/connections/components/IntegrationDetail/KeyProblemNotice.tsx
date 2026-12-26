import { Button, Notice } from '@goodboy/ui';
import type { WorkspaceId } from '@goodboy/types';
import type { KeyBinding } from '../../../../store/slices/integrations/verifyKey';
import { toolAccountOf } from '../../model/toolAccountOf';
import { ReplaceKeyForm } from './ReplaceKeyForm';

type Props = {
  readonly workspaceId: WorkspaceId;
  readonly binding: KeyBinding;
  readonly label: string;
  readonly isRefused: boolean;
  readonly isReplacing: boolean;
  readonly onReplace: () => void;
  readonly onReplaceDone: () => void;
};

export const KeyProblemNotice = ({
  workspaceId,
  binding,
  label,
  isRefused,
  isReplacing,
  onReplace,
  onReplaceDone,
}: Props) => (
  <div className="flex min-w-0 flex-col gap-default">
    <Notice
      tone="danger"
      placement="inline"
      role="alert"
      title={isRefused ? `${label} no longer accepts this key.` : `The ${label} key is missing.`}
      body="Requests fail until you paste a new one."
      actions={
        isReplacing ? null : (
          <Button size="sm" onClick={onReplace}>
            Paste a new key
          </Button>
        )
      }
    />
    {isReplacing ? (
      <ReplaceKeyForm
        workspaceId={workspaceId}
        tool={binding.provider}
        label={label}
        keyKind={toolAccountOf({ binding }).keyKind}
        onSaved={onReplaceDone}
        onCancel={onReplaceDone}
      />
    ) : null}
  </div>
);
