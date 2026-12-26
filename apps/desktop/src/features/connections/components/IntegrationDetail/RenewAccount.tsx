import type { WorkspaceId } from '@goodboy/types';
import type { KeyBinding } from '../../../../store/slices/integrations/verifyKey';
import { ConnectTool } from '../../../connect/ConnectTool';
import { toolAccountOf } from '../../model/toolAccountOf';
import { ReplaceKeyForm } from './ReplaceKeyForm';

type Props = {
  readonly workspaceId: WorkspaceId;
  readonly binding: KeyBinding;
  readonly label: string;
  readonly onDone: () => void;
};

export const RenewAccount = ({ workspaceId, binding, label, onDone }: Props) => {
  if (binding.provider === 'gitlab') {
    return <ConnectTool workspaceId={workspaceId} tool="gitlab" onDone={onDone} onClose={onDone} />;
  }
  return (
    <ReplaceKeyForm
      workspaceId={workspaceId}
      tool={binding.provider}
      label={label}
      keyKind={toolAccountOf({ binding }).keyKind}
      onSaved={onDone}
      onCancel={onDone}
    />
  );
};
