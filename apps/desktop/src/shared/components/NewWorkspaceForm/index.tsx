import { Skeleton } from '@goodboy/ui';
import type { WorkspaceId } from '@goodboy/types';
import { copyOf } from './newWorkspaceCopy';
import { NewWorkspaceBody } from './NewWorkspaceBody';
import type { NewWorkspaceMode } from './newWorkspaceMode';
import { useNewWorkspace } from './useNewWorkspace';
import type { DraftStart } from './useWorkspaceDraft';

type NewWorkspaceTitleRole = 'title' | 'heading';

type CreatedParams = {
  readonly workspaceId: WorkspaceId;
};

type Props = {
  readonly mode: Exclude<NewWorkspaceMode, 'first-run'>;
  readonly workspaceId?: WorkspaceId;
  readonly start?: DraftStart;
  readonly titleRole?: NewWorkspaceTitleRole;
  readonly hasTitle?: boolean;
  readonly onCreated?: (params: CreatedParams) => void;
  readonly onCancel?: () => void;
  readonly backLabel?: string;
  readonly error?: string | null;
};

const TITLE_CLASS = {
  title: 'text-title',
  heading: 'text-heading',
} as const satisfies Record<NewWorkspaceTitleRole, string>;

export const NewWorkspaceForm = ({
  mode,
  workspaceId,
  start = 'folder',
  titleRole = 'title',
  hasTitle = true,
  onCreated,
  onCancel,
  backLabel = 'Back',
  error = null,
}: Props) => {
  const model = useNewWorkspace({ mode, workspaceId, start, onCreated });
  const copy = copyOf({ mode, targetName: mode === 'add' ? model.draft.name : '' });
  return (
    <NewWorkspaceBody
      model={model}
      label={copy.title}
      onBack={onCancel ?? null}
      backLabel={backLabel}
      error={error}
      head={
        <>
          {hasTitle ? (
            <div className="flex flex-col gap-2">
              <h2
                tabIndex={-1}
                className={`${TITLE_CLASS[titleRole]} text-foreground outline-none`}
              >
                {copy.title}
              </h2>
              <p className="text-prose text-muted-foreground">{copy.lede}</p>
            </div>
          ) : null}
          {model.stage === 'looking' ? <Skeleton className="h-36 w-full rounded-lg" /> : null}
        </>
      }
    />
  );
};
