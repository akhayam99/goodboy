import { useEffect, useRef, useState, type ReactNode } from 'react';
import { TriangleAlert, Folder, FolderGit2 } from '@goodboy/ui/icons';
import type { Project, WorkspaceGitStatus } from '@goodboy/types';
import { cn, ICON_SIZE, ROW_INTERACTIVE, TEXT_ROLE, Tooltip, TruncatedText } from '@goodboy/ui';

import { folderPlaceCopy } from '../../copy/folderPlaceCopy';
import { useAppStore } from '../../../store';
import { ProjectRowEditor } from './ProjectRowEditor';
import type { ProjectRowState } from './projectRowState';
import { ProjectStarToggle } from './ProjectStarToggle';

const NO_DESCRIPTION = 'No description';

type Props = {
  readonly project: Project;
  readonly busy: boolean;
  readonly status: WorkspaceGitStatus | null;
  readonly editorExtra?: ReactNode;
  readonly badge?: ReactNode;
  readonly scripts?: ReactNode;
  readonly isInitiallyOpen?: boolean;
  readonly isFocused?: boolean;
  readonly state?: ProjectRowState | null;
  readonly onUnlink: (params: { readonly project: Project }) => Promise<void>;
};

export const ProjectLinkCompactRow = ({
  project,
  busy,
  status,
  editorExtra,
  badge,
  scripts,
  isInitiallyOpen = false,
  isFocused = false,
  state = null,
  onUnlink,
}: Props) => {
  const [isEditorOpen, setIsEditorOpen] = useState(isInitiallyOpen);
  const isRepo = project.kind === 'repo';
  const KindIcon = isRepo ? FolderGit2 : Folder;
  const isGone = useAppStore((state) => state.folderPresence[project.id] === 'missing');
  const isFolderMissing = status?.state === 'missing' || (!isRepo && isGone);
  const description = project.description ?? '';

  const rowRef = useRef<HTMLLIElement>(null);
  const nameRef = useRef<HTMLButtonElement>(null);
  const [focusEntry, setFocusEntry] = useState({ isFocused, isEmpty: description === '' });
  if (focusEntry.isFocused !== isFocused) {
    setFocusEntry({ isFocused, isEmpty: description === '' });
  }
  const shouldFocusDescription = focusEntry.isFocused && focusEntry.isEmpty;

  useEffect(() => {
    if (!focusEntry.isFocused) {
      return;
    }
    rowRef.current?.scrollIntoView({ block: 'nearest' });
    if (!focusEntry.isEmpty) {
      nameRef.current?.focus();
    }
  }, [focusEntry]);

  const toggleEditor = () => setIsEditorOpen((open) => !open);

  return (
    <li
      ref={rowRef}
      data-project-row={project.name}
      className="col-span-full grid grid-cols-subgrid gap-y-1"
    >
      <div
        onClick={toggleEditor}
        className={cn(
          'col-span-full grid min-h-8 min-w-0 py-1 grid-cols-subgrid items-center rounded-md text-left',
          ROW_INTERACTIVE,
        )}
      >
        <div className="flex">
          <ProjectStarToggle project={project} busy={busy} />
        </div>
        <KindIcon
          size={ICON_SIZE.row}
          role="img"
          aria-label={isRepo ? 'Repository' : 'Folder'}
          className="shrink-0 text-muted-foreground"
        />
        <Tooltip content={project.rootPath} anchorClassName="flex min-w-0">
          <button
            ref={nameRef}
            type="button"
            aria-expanded={isEditorOpen}
            aria-label={`Edit ${project.name}`}
            onClick={(event) => {
              event.stopPropagation();
              toggleEditor();
            }}
            className="truncate rounded-sm text-ui text-foreground hover:underline"
          >
            {project.name}
          </button>
        </Tooltip>
        <span className="flex min-w-0 items-center gap-2">
          {description !== '' ? (
            <TruncatedText
              lines={2}
              isFocusable
              className="min-w-0 text-meta text-muted-foreground"
            >
              {description}
            </TruncatedText>
          ) : (
            <span className={cn('text-meta', TEXT_ROLE.hint)}>{NO_DESCRIPTION}</span>
          )}
        </span>
        {isFolderMissing ? (
          <span className="flex shrink-0 items-center gap-1 text-meta text-danger">
            <TriangleAlert size={ICON_SIZE.control} aria-hidden />
            {folderPlaceCopy.folderMissing}
          </span>
        ) : (
          <span className="flex shrink-0">{state?.mark}</span>
        )}
        <span className="flex shrink-0" onClick={(event) => event.stopPropagation()}>
          {isFolderMissing ? null : state?.action}
        </span>
        <span className="flex shrink-0 items-center gap-2">
          {badge}
          {project.baseBranch != null && project.baseBranch !== '' ? (
            <span className="shrink-0 rounded-sm bg-muted px-2 py-0.5 text-code text-muted-foreground">
              {project.baseBranch}
            </span>
          ) : null}
        </span>
      </div>
      {state === null || state.note === null || isFolderMissing ? null : (
        <div className="col-span-5 col-start-3">{state.note}</div>
      )}
      {isEditorOpen ? (
        <div className="col-span-5 col-start-3">
          <ProjectRowEditor
            project={project}
            busy={busy}
            shouldFocusDescription={shouldFocusDescription}
            onUnlink={() => void onUnlink({ project })}
            ignoreField={editorExtra}
            scriptsField={scripts}
          />
        </div>
      ) : null}
    </li>
  );
};
