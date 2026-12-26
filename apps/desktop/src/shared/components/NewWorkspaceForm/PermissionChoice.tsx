import { SegmentedTabs } from '@goodboy/ui';
import { DEFAULT_MODE_COPY } from '../../copy/defaultModeCopy';
import { MODE_COPY, PICKER_MODES } from '../../copy/modeCopy';
import { FormSection } from '../FormSection';
import { NEW_WORKSPACE_PERMISSION_COPY } from './newWorkspacePermissionCopy';
import type { WorkspaceDraft } from './useWorkspaceDraft';

type Props = {
  readonly draft: Pick<
    WorkspaceDraft,
    'permissionMode' | 'setPermissionMode' | 'isCreating' | 'reconnectOffer'
  >;
};

export const PermissionChoice = ({ draft }: Props) => (
  <FormSection
    label={NEW_WORKSPACE_PERMISSION_COPY.heading}
    help={NEW_WORKSPACE_PERMISSION_COPY.help}
  >
    <SegmentedTabs
      ariaLabel={DEFAULT_MODE_COPY.label}
      size="sm"
      value={draft.permissionMode}
      options={PICKER_MODES.map((mode) => ({
        value: mode,
        label: MODE_COPY[mode].label,
        disabled: draft.isCreating,
      }))}
      onChange={draft.setPermissionMode}
    />
    <div className="flex flex-col gap-1 text-meta text-faint-foreground">
      <p className="text-muted-foreground">{MODE_COPY[draft.permissionMode].promise}</p>
      <p>{NEW_WORKSPACE_PERMISSION_COPY.lead}</p>
      {draft.reconnectOffer === null ? null : (
        <p>
          If you reconnect {draft.reconnectOffer.candidate.workspaceName}, it keeps the permissions
          it had.
        </p>
      )}
    </div>
  </FormSection>
);
