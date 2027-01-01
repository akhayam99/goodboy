import { useState } from 'react';
import { Button, Notice, formatError } from '@goodboy/ui';
import type { Project } from '@goodboy/types';
import { useAppStore } from '../../store';
import type { FolderGitNotice as Found } from '../../store/slices/folder-purpose/state';

type Props = {
  readonly project: Project;
  readonly notice: Found;
};

type Choice = {
  readonly label: string;
  readonly run: () => Promise<void>;
};

type ChooseParams = {
  readonly choice: Choice;
};

export const FolderGitNotice = ({ project, notice }: Props) => {
  const projectId = project.id;
  const keepInPlace = useAppStore((state) => state.keepFolderInPlace);
  const switchToRepo = useAppStore((state) => state.switchFolderToRepo);
  const [busy, setBusy] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const use: Choice = { label: 'Use the repository', run: () => switchToRepo({ projectId }) };
  const keep: Choice = { label: 'Keep only this folder', run: () => keepInPlace({ projectId }) };

  const choose = async ({ choice }: ChooseParams) => {
    setBusy(choice.label);
    setError(null);
    try {
      await choice.run();
    } catch (err) {
      setError(formatError(err));
    } finally {
      setBusy(null);
    }
  };

  return (
    <Notice
      tone="info"
      placement="inline"
      role="status"
      title={`${project.name} is inside a git repository.`}
      body={`The repository is at ${notice.rootPath}. Use it, or keep editing only this folder.`}
      detail={error}
      actions={
        <>
          <Button
            size="xs"
            variant="secondary"
            disabled={busy !== null}
            isBusy={busy === use.label}
            onClick={() => void choose({ choice: use })}
          >
            {use.label}
          </Button>
          <Button
            size="xs"
            variant="ghost"
            disabled={busy !== null}
            isBusy={busy === keep.label}
            onClick={() => void choose({ choice: keep })}
          >
            {keep.label}
          </Button>
        </>
      }
    />
  );
};
