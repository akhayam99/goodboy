import type { WorkspaceId } from '@goodboy/types';
import type { NewWorkspaceMode } from '../newWorkspaceMode';
import { useCloneRepository, type CloneRepository } from '../useCloneRepository';
import { useCodeFolders, type CodeFolders } from '../useCodeFolders';
import { useWorkspaceDraft, type DraftStart, type WorkspaceDraft } from '../useWorkspaceDraft';

type CreatedParams = {
  readonly workspaceId: WorkspaceId;
};

type Params = {
  readonly mode: NewWorkspaceMode;
  readonly workspaceId?: WorkspaceId;
  readonly start?: DraftStart;
  readonly replacedWorkspaceId?: WorkspaceId | null;
  readonly onCreated?: (params: CreatedParams) => void;
};

export type NewWorkspaceStage =
  'looking' | 'found' | 'nothing-found' | 'cloning' | 'folders' | 'scratch' | 'drop';

export type NewWorkspace = {
  readonly mode: NewWorkspaceMode;
  readonly stage: NewWorkspaceStage;
  readonly draft: WorkspaceDraft;
  readonly clone: CloneRepository;
  readonly code: CodeFolders;
  readonly isReading: boolean;
  readonly isBusy: boolean;
  readonly takeMarked: () => void;
};

type StageParams = {
  readonly mode: NewWorkspaceMode;
  readonly draft: WorkspaceDraft;
  readonly clone: CloneRepository;
  readonly code: CodeFolders;
};

const stageOf = ({ mode, draft, clone, code }: StageParams): NewWorkspaceStage => {
  if (draft.stage !== 'empty') {
    return draft.stage;
  }
  if (mode === 'add') {
    return 'drop';
  }
  if (clone.isOpen) {
    return 'cloning';
  }
  if (code.isLooking) {
    return 'looking';
  }
  return code.choices.length > 0 ? 'found' : 'nothing-found';
};

export const useNewWorkspace = ({
  mode,
  workspaceId,
  start = 'folder',
  replacedWorkspaceId = null,
  onCreated,
}: Params): NewWorkspace => {
  const draft = useWorkspaceDraft({ mode, workspaceId, start, replacedWorkspaceId, onCreated });
  const code = useCodeFolders({
    isEnabled: mode !== 'add',
    ignoredWorkspaceId: replacedWorkspaceId,
  });
  const clone = useCloneRepository({
    onCloned: ({ path }) => void draft.adopt({ paths: [path], sourcePath: path }),
  });
  const isReading = draft.readingPath !== null || draft.isPicking;

  const takeMarked = (): void => {
    if (code.marked === null) {
      return;
    }
    void draft.adopt({
      paths: code.kept.map((repository) => repository.path),
      sourcePath: code.marked.path,
    });
  };

  return {
    mode,
    stage: stageOf({ mode, draft, clone, code }),
    draft,
    clone,
    code,
    isReading,
    isBusy: isReading || draft.isCreating || clone.status !== 'idle',
    takeMarked,
  };
};
