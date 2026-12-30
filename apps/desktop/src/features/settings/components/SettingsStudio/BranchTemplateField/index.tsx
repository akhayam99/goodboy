import { useEffect, useId, useRef, useState } from 'react';
import {
  BRANCH_PLACEHOLDERS,
  branchTemplateProblem,
  DEFAULT_BRANCH_TEMPLATE,
  NO_TASK_BRANCH_TEMPLATE,
} from '@goodboy/core/slug';
import type { WorkspaceId } from '@goodboy/types';
import {
  Chip,
  FieldError,
  fieldErrorAriaOf,
  Input,
  Listbox,
  type ListboxOption,
} from '@goodboy/ui';
import { useAppStore } from '../../../../../store';
import { selectWorkspaceResolvedSettings } from '../../../../../store/slices/overrides/selectResolvedSettings';
import { BranchPrefixInput } from './BranchPrefixInput';
import { branchPreview } from './branchPreview';
import { useEnglishPreviewSlug } from './useEnglishPreviewSlug';
import {
  lastSessionGoal,
  lastSessionTaskId,
  SAMPLE_GOAL,
  SAMPLE_TASK_ID,
} from './branchPreviewSource';
import { branchTemplateProblemCopy } from './branchTemplateProblemCopy';
import { SaveErrorHelp } from '../SaveErrorHelp';
import { useWorkspaceOverrideSave } from '../../../hooks/useWorkspaceOverrideSave';
import { NO_DICTATION } from '../../../../../shared/dictation/NO_DICTATION';

type Props = {
  readonly workspaceId: WorkspaceId;
};

type Choice = 'plain' | 'task' | 'pattern';

const choiceOf = (template: string): Choice => {
  if (template === NO_TASK_BRANCH_TEMPLATE) {
    return 'plain';
  }
  if (template === DEFAULT_BRANCH_TEMPLATE) {
    return 'task';
  }
  return 'pattern';
};

const PRESET: Readonly<Record<Exclude<Choice, 'pattern'>, string>> = {
  plain: NO_TASK_BRANCH_TEMPLATE,
  task: DEFAULT_BRANCH_TEMPLATE,
};

const OPTIONS: ReadonlyArray<ListboxOption<Choice>> = [
  { value: 'task', label: 'With the task id' },
  { value: 'plain', label: 'Without the task id' },
  { value: 'pattern', label: 'Your own pattern' },
];

export const BranchTemplateField = ({ workspaceId }: Props) => {
  const stored = useAppStore(
    (state) => state.workspaceOverrides[workspaceId]?.defaultBranchTemplate ?? null,
  );
  const prefix = useAppStore(
    (state) => selectWorkspaceResolvedSettings({ state, workspaceId }).defaultBranchPrefix,
  );
  const user = useAppStore(
    (state) => state.githubWorkspaceStatus[workspaceId]?.user ?? state.githubStatus?.user ?? null,
  );
  const goal = useAppStore((state) => lastSessionGoal({ state, workspaceId }));
  const taskId = useAppStore((state) => lastSessionTaskId({ state, workspaceId }));
  const templateSave = useWorkspaceOverrideSave({
    workspaceId,
    field: 'branchTemplate',
    saved: stored === null || stored.trim() === '' ? DEFAULT_BRANCH_TEMPLATE : stored,
    patchOf: ({ value }) => ({
      defaultBranchTemplate: value === DEFAULT_BRANCH_TEMPLATE ? null : value,
    }),
  });
  const prefixSave = useWorkspaceOverrideSave({
    workspaceId,
    field: 'branchPrefix',
    saved: prefix,
    patchOf: ({ value }) => ({ defaultBranchPrefix: value }),
  });
  const prefixErrorId = useId();
  const template = templateSave.value;
  const [isCustomOpen, setIsCustomOpen] = useState(choiceOf(template) === 'pattern');
  const [draft, setDraft] = useState(template);
  const isBusy = templateSave.isSaving;
  const inputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    setDraft(template);
    if (choiceOf(template) === 'pattern') {
      setIsCustomOpen(true);
    }
  }, [template]);

  const picked: Choice = isCustomOpen ? 'pattern' : choiceOf(template);
  const shown = picked === 'pattern' ? draft : template;
  const problem = branchTemplateProblem({ template: shown });
  const problemId = useId();
  const problemText =
    problem === null ? null : branchTemplateProblemCopy({ problem, template: shown });
  const previewGoal = goal ?? SAMPLE_GOAL;
  const previewTask = taskId ?? SAMPLE_TASK_ID;
  useEnglishPreviewSlug({ workspaceId, goal: previewGoal, taskId: previewTask });
  const preview = (forTemplate: string, withTask: boolean) =>
    branchPreview({
      template: forTemplate,
      prefix: prefixSave.value,
      user,
      goal: previewGoal,
      taskId: withTask ? previewTask : null,
    });

  const save = async (next: string) => {
    if (next === template) {
      return;
    }
    await templateSave.save({ value: next });
  };

  const pick = (choice: Choice) => {
    if (choice === 'pattern') {
      setIsCustomOpen(true);
      setDraft(template);
      return;
    }
    setIsCustomOpen(false);
    void save(PRESET[choice]);
  };

  const commitDraft = () => {
    if (branchTemplateProblem({ template: draft }) !== null) {
      return;
    }
    void save(draft);
  };

  const insertPlaceholder = (placeholder: string) => {
    const token = `{${placeholder}}`;
    const input = inputRef.current;
    const at = input?.selectionStart ?? draft.length;
    const next = `${draft.slice(0, at)}${token}${draft.slice(at)}`;
    setDraft(next);
    input?.focus();
  };

  const isPattern = picked === 'pattern';
  const fromTask = preview(shown, true);
  const withoutTask = preview(shown, false);
  const lead = `${prefixSave.value}/`;
  const hasPrefix = !isPattern && fromTask.startsWith(lead);
  const example = picked === 'plain' ? withoutTask : fromTask;

  return (
    <div className="flex min-w-0 flex-col gap-tight">
      <div className="flex min-w-0 items-center gap-tight">
        {isPattern ? (
          <Input
            ref={inputRef}
            value={draft}
            onChange={(event) => setDraft(event.target.value)}
            onBlur={commitDraft}
            onKeyDown={(event) => {
              if (event.key === 'Enter') {
                commitDraft();
              }
            }}
            disabled={isBusy}
            spellCheck={false}
            autoComplete="off"
            {...NO_DICTATION}
            aria-label="Your own branch pattern"
            {...fieldErrorAriaOf({ id: problemId, error: problemText })}
            className="min-w-0 flex-1 font-mono text-code"
          />
        ) : (
          <span className="flex min-w-0 flex-1 items-center gap-tight">
            {hasPrefix ? (
              <>
                <BranchPrefixInput workspaceId={workspaceId} save={prefixSave} />
                <span aria-hidden className="text-faint-foreground">
                  /
                </span>
              </>
            ) : null}
            <span
              aria-label="Example of a branch name"
              className="min-w-0 truncate font-mono text-code text-foreground"
            >
              {hasPrefix ? example.slice(lead.length) : example}
            </span>
          </span>
        )}
        <Listbox
          size="sm"
          ariaLabel="Name of a new branch"
          value={picked}
          options={OPTIONS}
          disabled={isBusy}
          onChange={pick}
        />
      </div>
      {[prefixSave, templateSave].map((save, index) =>
        save.error === null ? null : (
          <SaveErrorHelp
            key={index === 0 ? 'prefix' : 'template'}
            id={`${prefixErrorId}-${index}`}
            save={save}
          />
        ),
      )}
      {isPattern && draft.includes('{prefix}') ? (
        <div className="flex items-center gap-tight">
          <span className="font-mono text-code text-muted-foreground">{'{prefix}'}</span>
          <BranchPrefixInput workspaceId={workspaceId} save={prefixSave} />
        </div>
      ) : null}
      {isPattern ? (
        <>
          <div role="group" aria-label="Placeholders" className="flex flex-wrap items-center gap-2">
            <span className="text-meta text-muted-foreground">Add</span>
            {BRANCH_PLACEHOLDERS.map((placeholder) => (
              <Chip
                key={placeholder}
                as="button"
                tone="neutral"
                kind="reference"
                ariaLabel={`Add {${placeholder}}`}
                onClick={() => insertPlaceholder(placeholder)}
                label={<span className="font-mono">{`{${placeholder}}`}</span>}
              />
            ))}
          </div>
          <FieldError id={problemId} error={problemText} />
          {problem === null ? (
            <p
              aria-live="polite"
              aria-label="Branch name preview"
              className="text-meta text-muted-foreground"
            >
              From a task <span className="font-mono text-foreground">{fromTask}</span>, without one{' '}
              <span className="font-mono text-foreground">{withoutTask}</span>
            </p>
          ) : null}
        </>
      ) : null}
    </div>
  );
};
