import { useId } from 'react';
import { Button, FieldError } from '@goodboy/ui';
import type { Project } from '@goodboy/types';
import { folderPlaceCopy } from '../../../../../shared/copy/folderPlaceCopy';
import { useChooseFolder } from '../../../../workspace/chooseFolder';

type Props = {
  readonly folder: Project;
};

export const FolderMissingLine = ({ folder }: Props) => {
  const errorId = useId();
  const place = useChooseFolder({ projectId: folder.id });
  return (
    <div className="flex min-w-0 flex-col gap-1">
      <div className="flex min-w-0 items-center gap-default">
        <span className="min-w-0 flex-1 text-meta text-danger">
          {folderPlaceCopy.folderMissing}
        </span>
        <Button variant="secondary" size="xs" isBusy={place.isBusy} onClick={place.choose}>
          {folderPlaceCopy.chooseFolder}
        </Button>
      </div>
      <FieldError id={errorId} error={place.error} />
    </div>
  );
};
