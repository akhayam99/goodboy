import { FolderOpen, GitBranch, Upload } from '@goodboy/ui/icons';
import { FOLDER_GIT_ACTION_LABEL } from '../../workspace/components/TrackWithGitFlow/folderGitActionLabel';
import type { ObjectKindDefinition, WorkFolderActionTarget } from '../types';

export type WorkFolderFacts = {
  readonly name: string;
  readonly isBusy: boolean;
  readonly onOpen: () => Promise<void> | undefined;
  readonly onTrack: (() => void) | null;
  readonly onPublish: (() => void) | null;
  readonly onBranches: (() => void) | null;
};

const BUSY = 'Still working on this folder';

type BusyParams = {
  readonly facts: WorkFolderFacts;
};

const blockedReason = ({ facts }: BusyParams): string | null => (facts.isBusy ? BUSY : null);

export const WORK_FOLDER_KIND: ObjectKindDefinition<WorkFolderActionTarget, WorkFolderFacts> = {
  noun: 'folder',
  facts: ({ target }) => (target.facts.name === '' ? null : target.facts),
  actions: [
    {
      id: 'workFolder.open',
      label: 'Open folder',
      icon: FolderOpen,
      group: 'open',
      when: () => true,
      run: ({ facts }) => facts.onOpen(),
    },
    {
      id: 'workFolder.track',
      label: FOLDER_GIT_ACTION_LABEL.track,
      icon: GitBranch,
      group: 'act',
      blockedReason,
      when: ({ facts }) => facts.onTrack !== null,
      run: ({ facts }) => facts.onTrack?.(),
    },
    {
      id: 'workFolder.publish',
      label: FOLDER_GIT_ACTION_LABEL.publish,
      icon: Upload,
      group: 'act',
      blockedReason,
      when: ({ facts }) => facts.onPublish !== null,
      run: ({ facts }) => facts.onPublish?.(),
    },
    {
      id: 'workFolder.branches',
      label: FOLDER_GIT_ACTION_LABEL.branches,
      icon: GitBranch,
      group: 'act',
      blockedReason,
      when: ({ facts }) => facts.onBranches !== null,
      run: ({ facts }) => facts.onBranches?.(),
    },
  ],
};
