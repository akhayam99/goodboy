import { TriangleAlert } from '@goodboy/ui/icons';
import { Button, FormActions, ICON_SIZE, Input, Textarea } from '@goodboy/ui';
import type { Project, ProjectId } from '@goodboy/types';

import { ProjectSelect } from './ProjectSelect';
import { projectById } from '../../../../store/slices/projects/projectIndex';
import { isSubmitChord } from '../../../../shared/keyboard/isSubmitChord';
import { isWindows } from '../../../../shared/platform/isWindows';
import { NO_DICTATION } from '../../../../shared/dictation/NO_DICTATION';

type Props = {
  readonly label: string;
  readonly name: string;
  readonly body: string;
  readonly projects: ReadonlyArray<Project>;
  readonly projectId: ProjectId;
  readonly error: string | null;
  readonly isSaving: boolean;
  readonly onNameChange: (value: string) => void;
  readonly onBodyChange: (value: string) => void;
  readonly onProjectChange: (projectId: ProjectId) => void;
  readonly onSave: () => void;
  readonly onCancel: () => void;
};

const BASH_EXAMPLE = '#!/usr/bin/env bash\nset -euo pipefail\npnpm test';
const ANY_SHELL_EXAMPLE = 'pnpm install\npnpm test';

export const ScriptEditor = ({
  label,
  name,
  body,
  projects,
  projectId,
  error,
  isSaving,
  onNameChange,
  onBodyChange,
  onProjectChange,
  onSave,
  onCancel,
}: Props) => {
  const projectName = projectById(projects, projectId)?.name ?? 'this folder';

  return (
    <section
      aria-label={label}
      className="flex flex-col gap-tight rounded-md bg-subtle p-default"
      onKeyDown={(event) => {
        if (event.key === 'Escape') {
          event.preventDefault();
          event.stopPropagation();
          onCancel();
          return;
        }
        if (isSubmitChord(event)) {
          event.preventDefault();
          onSave();
        }
      }}
    >
      <div className="flex flex-wrap items-center gap-tight">
        <Input
          value={name}
          onChange={(event) => onNameChange(event.target.value)}
          placeholder="Script name"
          aria-label="Script name"
          autoFocus
          className="min-w-0 flex-1"
        />
        {projects.length > 1 ? (
          <ProjectSelect
            projects={projects}
            projectId={projectId}
            ariaLabel="Script folder"
            onChange={onProjectChange}
          />
        ) : (
          <span className="shrink-0 text-meta text-muted-foreground">{projectName}</span>
        )}
      </div>
      <Textarea
        value={body}
        onChange={(event) => onBodyChange(event.target.value)}
        {...NO_DICTATION}
        aria-label="Script body"
        placeholder={isWindows() ? ANY_SHELL_EXAMPLE : BASH_EXAMPLE}
        className="w-full text-code"
        autoGrow
        minRows={4}
        maxRows={24}
        spellCheck={false}
        autoCorrect="off"
        autoCapitalize="off"
      />
      <FormActions
        leading={
          error === null ? (
            <p className="min-w-0 text-meta text-faint-foreground">
              Runs in any branch of {projectName}.
            </p>
          ) : (
            <p role="alert" className="flex min-w-0 items-center gap-1 text-meta text-danger">
              <TriangleAlert size={ICON_SIZE.row} aria-hidden />
              {error}
            </p>
          )
        }
      >
        <Button variant="ghost" size="sm" onClick={onCancel} className="text-muted-foreground">
          Cancel
        </Button>
        <Button size="sm" onClick={onSave} isBusy={isSaving}>
          Save
        </Button>
      </FormActions>
    </section>
  );
};
