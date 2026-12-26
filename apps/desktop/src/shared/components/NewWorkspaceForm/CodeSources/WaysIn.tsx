import { GitBranch, Plus } from '@goodboy/ui/icons';
import { ICON_SIZE } from '@goodboy/ui';
import { formatCombo } from '../../../keyboard/formatCombo';
import { CONCEPT_ICONS } from '../../conceptIcons';
import { PickRow } from '../../PickRows/PickRow';
import type { NewWorkspace } from '../useNewWorkspace';
import { CHOOSE_FOLDER_COMBO } from '../chooseFolderCombo';

type Props = {
  readonly model: NewWorkspace;
};

const FolderIcon = CONCEPT_ICONS.projectFolder;

export const WaysIn = ({ model }: Props) => {
  const { draft, clone, isBusy } = model;
  return (
    <div className="flex min-w-0 flex-col gap-0.5">
      <PickRow
        icon={<FolderIcon size={ICON_SIZE.control} />}
        title="Choose a folder"
        detail="A repository, or a folder with several"
        end={formatCombo({ combo: CHOOSE_FOLDER_COMBO })}
        isDisabled={isBusy}
        onPick={() => void draft.choose()}
      />
      <PickRow
        icon={<GitBranch size={ICON_SIZE.control} />}
        title="Clone a repository"
        detail="From GitHub, GitLab or Bitbucket"
        isDisabled={isBusy}
        onPick={clone.open}
      />
      <PickRow
        icon={<Plus size={ICON_SIZE.control} />}
        title="Start a new one"
        detail="An empty folder with git"
        isDisabled={isBusy}
        onPick={draft.startScratch}
      />
    </div>
  );
};
