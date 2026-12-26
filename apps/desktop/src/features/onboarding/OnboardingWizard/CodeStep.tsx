import { useShallow } from 'zustand/react/shallow';
import { Button } from '@goodboy/ui';
import type { WorkspaceId } from '@goodboy/types';
import { NewWorkspaceBody } from '../../../shared/components/NewWorkspaceForm/NewWorkspaceBody';
import {
  useNewWorkspace,
  type NewWorkspaceStage,
} from '../../../shared/components/NewWorkspaceForm/useNewWorkspace';
import { joinWords } from '../../../shared/utils/joinWords';
import { pluralize } from '../../../shared/utils/pluralize';
import { useAppStore } from '../../../store';
import { LaunchStep } from './LaunchStep';

const NAMES_SHOWN = 3;

type CreatedParams = {
  readonly workspaceId: WorkspaceId;
};

type Props = {
  readonly status: 'later' | 'current' | 'done';
  readonly workspaceId: WorkspaceId | null;
  readonly emptyWorkspaceId: WorkspaceId | null;
  readonly replacedWorkspaceId: WorkspaceId | null;
  readonly skippedFolders: number;
  readonly isLocked: boolean;
  readonly error: string | null;
  readonly onChange: () => void;
  readonly onKeep: () => void;
  readonly onCreated: (params: CreatedParams) => void;
};

type Head = {
  readonly title: string;
  readonly help: string | null;
};

const HEAD: Readonly<Record<NewWorkspaceStage, Head>> = {
  looking: { title: 'Looking for your code', help: null },
  found: { title: 'Where do you want to work?', help: null },
  'nothing-found': {
    title: 'Where is your code?',
    help: 'Drop a folder on this window, or pick one of these.',
  },
  cloning: { title: 'Clone a repository', help: null },
  folders: { title: 'Check what goes in', help: null },
  scratch: { title: 'Start a new one', help: null },
  drop: { title: 'Where is your code?', help: null },
};

export const CodeStep = ({
  status,
  workspaceId,
  emptyWorkspaceId,
  replacedWorkspaceId,
  skippedFolders,
  isLocked,
  error,
  onChange,
  onKeep,
  onCreated,
}: Props) => {
  const model = useNewWorkspace({
    mode: 'first-run',
    ...(emptyWorkspaceId !== null && { workspaceId: emptyWorkspaceId }),
    replacedWorkspaceId,
    onCreated,
  });
  const emptyName = useAppStore(
    (state) =>
      state.workspaces.find((workspace) => workspace.id === emptyWorkspaceId)?.name ?? null,
  );
  const name = useAppStore(
    (state) => state.workspaces.find((workspace) => workspace.id === workspaceId)?.name ?? null,
  );
  const skippedLine =
    skippedFolders === 0
      ? null
      : `${pluralize(skippedFolders, 'folder')} of the backup ${skippedFolders === 1 ? "isn't" : "aren't"} on this Mac.`;
  const folders = useAppStore(
    useShallow((state) =>
      state.projects
        .filter((project) => project.workspaceId === workspaceId)
        .map((project) => project.name),
    ),
  );

  const projectNames =
    folders.length > NAMES_SHOWN ? `${folders.length} projects` : joinWords({ words: folders });
  const projectsLine = skippedLine === null ? projectNames : `${projectNames}.`;

  if (status === 'later') {
    return <LaunchStep ordinal={2} status="later" title="Your code" />;
  }

  if (status === 'done') {
    return (
      <LaunchStep
        ordinal={2}
        status="done"
        title={`${name ?? 'Your workspace'} is your workspace`}
        help={[projectsLine, skippedLine].filter((part) => part !== null).join(' ')}
        end={
          <Button
            size="sm"
            variant="quiet"
            isFlush
            disabled={isLocked}
            aria-label="Change the workspace"
            onClick={onChange}
          >
            Change
          </Button>
        }
      />
    );
  }

  const { stage, draft } = model;
  const back = draft.backToEmpty;
  const isAsking = stage === 'found' || stage === 'nothing-found';
  const head =
    emptyName !== null && isAsking
      ? { title: `Where is the code of ${emptyName}?`, help: skippedLine ?? HEAD[stage].help }
      : HEAD[stage];
  const hasQuestions = stage === 'folders' || stage === 'scratch';
  return (
    <LaunchStep
      ordinal={2}
      status={stage === 'looking' ? 'working' : 'current'}
      title={head.title}
      help={head.help}
      end={
        hasQuestions ? (
          <Button size="sm" variant="quiet" isFlush disabled={draft.isCreating} onClick={back}>
            Choose another
          </Button>
        ) : workspaceId === null ? null : (
          <Button size="sm" variant="quiet" isFlush disabled={model.isBusy} onClick={onKeep}>
            {`Keep ${name ?? 'it'}`}
          </Button>
        )
      }
    >
      {stage === 'looking' ? null : (
        <NewWorkspaceBody model={model} label="Your code" error={error} />
      )}
    </LaunchStep>
  );
};
