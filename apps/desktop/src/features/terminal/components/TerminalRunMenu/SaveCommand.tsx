import { useState } from 'react';
import { formatError } from '@goodboy/ui';
import type { Project, WorkspaceId } from '@goodboy/types';
import { useAppStore } from '../../../../store';
import { ScriptEditor } from '../../../scripts';

type Props = {
  readonly workspaceId: WorkspaceId;
  readonly project: Project;
  readonly onSaved: () => void;
  readonly onCancel: () => void;
};

const KEEP_PROJECT = (): void => undefined;

export const SaveCommand = ({ workspaceId, project, onSaved, onCancel }: Props) => {
  const saveScript = useAppStore((state) => state.saveScript);
  const [name, setName] = useState('');
  const [body, setBody] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [isSaving, setIsSaving] = useState(false);
  const save = async (): Promise<void> => {
    if (name.trim() === '' || body.trim() === '') {
      setError('Give the command a name and a body.');
      return;
    }
    setIsSaving(true);
    try {
      await saveScript({ workspaceId, projectId: project.id, name: name.trim(), body });
      onSaved();
    } catch (failure) {
      setError(formatError(failure));
    } finally {
      setIsSaving(false);
    }
  };
  return (
    <ScriptEditor
      label="Save a command"
      name={name}
      body={body}
      projects={[project]}
      projectId={project.id}
      error={error}
      isSaving={isSaving}
      onNameChange={setName}
      onBodyChange={setBody}
      onProjectChange={KEEP_PROJECT}
      onSave={() => void save()}
      onCancel={onCancel}
    />
  );
};
