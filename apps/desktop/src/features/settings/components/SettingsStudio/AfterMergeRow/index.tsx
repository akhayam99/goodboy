import { useEffect, useMemo, useState } from 'react';
import { useShallow } from 'zustand/react/shallow';
import { AFTER_MERGE_RULES, type AfterMergeRule, type WorkspaceId } from '@goodboy/types';
import { Listbox, type ListboxOption } from '@goodboy/ui';
import { useAppStore } from '../../../../../store';
import { DEFAULT_AFTER_MERGE_RULE } from '../../../../../store/slices/branch-cleanup';
import { repoDeletesMergedBranches } from '../../../../../store/slices/branch-cleanup/repoDeletesMergedBranches';
import { useWorkspaceOverrideSave } from '../../../hooks/useWorkspaceOverrideSave';
import { WorkspaceFieldRow } from '../WorkspaceFieldRow';
import {
  AFTER_MERGE_HELP,
  AFTER_MERGE_SHORT_LABEL,
  githubAutoDeleteNote,
} from '../../../../../shared/utils/afterMergeCopy';

type Props = {
  readonly workspaceId: WorkspaceId;
};

type RepoProject = {
  readonly name: string;
  readonly rootPath: string;
};

type ReposParams = Props & {
  readonly repos: ReadonlyArray<RepoProject>;
};

const useGithubAutoDeleteRepos = ({ workspaceId, repos }: ReposParams): ReadonlyArray<string> => {
  const [autoDeleting, setAutoDeleting] = useState<ReadonlyArray<string>>([]);

  useEffect(() => {
    let isCancelled = false;
    void Promise.all(
      repos.map(async (repo) => ({
        name: repo.name,
        deletes: await repoDeletesMergedBranches({ repoRoot: repo.rootPath, workspaceId }),
      })),
    ).then((results) => {
      if (isCancelled) {
        return;
      }
      setAutoDeleting(results.filter((result) => result.deletes === true).map((r) => r.name));
    });
    return () => {
      isCancelled = true;
    };
  }, [repos, workspaceId]);

  return autoDeleting;
};

export const AfterMergeRow = ({ workspaceId }: Props) => {
  const rule = useAppStore(
    (state) => state.workspaceOverrides[workspaceId]?.afterMerge ?? DEFAULT_AFTER_MERGE_RULE,
  );
  const repoProjects = useAppStore(
    useShallow((state) =>
      state.projects.filter(
        (project) => project.workspaceId === workspaceId && project.kind === 'repo',
      ),
    ),
  );
  const repos = useMemo(
    () => repoProjects.map((project) => ({ name: project.name, rootPath: project.rootPath })),
    [repoProjects],
  );
  const save = useWorkspaceOverrideSave<AfterMergeRule>({
    workspaceId,
    field: 'afterMerge',
    saved: rule,
    patchOf: ({ value }) => ({ afterMerge: value }),
  });
  const autoDeleting = useGithubAutoDeleteRepos({ workspaceId, repos });
  const isOriginRedundant = repos.length > 0 && autoDeleting.length === repos.length;

  const options = useMemo(
    (): ReadonlyArray<ListboxOption<AfterMergeRule>> =>
      AFTER_MERGE_RULES.map((value) => ({
        value,
        label: AFTER_MERGE_SHORT_LABEL[value],
        ...(value === 'local-and-origin' &&
          isOriginRedundant && { disabledReason: 'GitHub already deletes the branch' }),
      })),
    [isOriginRedundant],
  );
  const note =
    autoDeleting.length === 0 ? null : githubAutoDeleteNote({ projectNames: autoDeleting });

  return (
    <WorkspaceFieldRow
      workspaceId={workspaceId}
      field="afterMerge"
      help={
        <>
          {AFTER_MERGE_HELP[save.value]}
          {note === null ? null : ` ${note}`}
        </>
      }
    >
      <Listbox
        size="sm"
        ariaLabel="After the pull request merges"
        value={save.value}
        options={options}
        onChange={(next) => void save.save({ value: next })}
      />
    </WorkspaceFieldRow>
  );
};
