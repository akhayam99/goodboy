import { useState } from 'react';
import {
  WORKSPACE_DESCRIPTION_MAX_LENGTH,
  type WorkspaceAudience,
  type WorkspaceId,
} from '@goodboy/types';
import { Button, FormActions, Input, SegmentedTabs, formatError } from '@goodboy/ui';
import { CHECK_STATE } from '../../../store/slices/notifications/errorRecovery';
import { useAppStore } from '../../../store';
import { AUDIENCE_OPTIONS } from './audienceOptions';
import { DetailsSection, type DetailsSectionAnchor } from './DetailsSection';

type Props = {
  readonly workspaceId: WorkspaceId;
  readonly nameAnchor?: DetailsSectionAnchor;
  readonly onClose: () => void;
};

const NAME_ID = 'workspace-details-name';
const DESCRIPTION_ID = 'workspace-details-description';
const NAME_MAX_LENGTH = 60;

export const WorkspaceDetailsForm = ({ workspaceId, nameAnchor, onClose }: Props) => {
  const workspace = useAppStore((s) => s.workspaces.find((w) => w.id === workspaceId) ?? null);
  const updateWorkspaceDetails = useAppStore((s) => s.updateWorkspaceDetails);
  const reportError = useAppStore((s) => s.reportError);
  const savedName = workspace?.name ?? '';
  const savedDescription = workspace?.description ?? '';
  const savedAudience = workspace?.audience ?? null;
  const [name, setName] = useState(savedName);
  const [description, setDescription] = useState(savedDescription);
  const [audience, setAudience] = useState<WorkspaceAudience | null>(savedAudience);
  const [error, setError] = useState<string | null>(null);
  const [isSaving, setIsSaving] = useState(false);
  const [seen, setSeen] = useState({ savedName, savedDescription, savedAudience });

  if (
    seen.savedName !== savedName ||
    seen.savedDescription !== savedDescription ||
    seen.savedAudience !== savedAudience
  ) {
    setSeen({ savedName, savedDescription, savedAudience });
    setName(savedName);
    setDescription(savedDescription);
    setAudience(savedAudience);
  }

  if (workspace == null) {
    return null;
  }

  const isChanged =
    name.trim() !== savedName ||
    description.trim() !== savedDescription ||
    audience !== savedAudience;
  const isSavable = isChanged && name.trim() !== '' && !isSaving;

  const save = async (): Promise<void> => {
    setIsSaving(true);
    setError(null);
    try {
      await updateWorkspaceDetails({ workspaceId, name, description, audience });
      onClose();
    } catch (err) {
      setError(formatError(err));
      void reportError({
        recovery: CHECK_STATE,
        title: "Couldn't save the workspace details",
        error: err,
        workspaceId,
      });
    } finally {
      setIsSaving(false);
    }
  };

  return (
    <form
      aria-label="Workspace details"
      className="flex min-w-0 flex-col gap-section"
      onSubmit={(event) => {
        event.preventDefault();
        if (!isSavable) {
          return;
        }
        void save();
      }}
    >
      <DetailsSection
        label="Name"
        anchor="workspace-name"
        anchorState={nameAnchor}
        htmlFor={NAME_ID}
        help="Shown in the title bar and the workspace switcher."
      >
        <Input
          id={NAME_ID}
          type="text"
          size="md"
          value={name}
          aria-label="Workspace name"
          placeholder={workspace.slug}
          maxLength={NAME_MAX_LENGTH}
          disabled={isSaving}
          onChange={(event) => setName(event.target.value)}
        />
      </DetailsSection>
      <DetailsSection
        label="What it is"
        htmlFor={DESCRIPTION_ID}
        help="One plain line, up to 80 characters."
      >
        <Input
          id={DESCRIPTION_ID}
          type="text"
          size="md"
          value={description}
          aria-label="What it is"
          placeholder="Payments platform and public API"
          maxLength={WORKSPACE_DESCRIPTION_MAX_LENGTH}
          disabled={isSaving}
          onChange={(event) => setDescription(event.target.value)}
        />
      </DetailsSection>
      <DetailsSection label="Who it is for">
        <SegmentedTabs
          ariaLabel="Who it is for"
          size="sm"
          options={AUDIENCE_OPTIONS}
          value={audience}
          onChange={(next) => {
            if (isSaving) {
              return;
            }
            setAudience(next);
          }}
        />
      </DetailsSection>
      <FormActions error={error}>
        <Button variant="ghost" disabled={isSaving} onClick={onClose}>
          Cancel
        </Button>
        <Button type="submit" disabled={!isSavable} isBusy={isSaving} busyLabel="Saving">
          {error === null ? 'Save details' : 'Retry'}
        </Button>
      </FormActions>
    </form>
  );
};
