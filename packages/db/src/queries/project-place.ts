import type { FolderPurpose, Project, ProjectId } from '@goodboy/types';
import type { Database, PlainStatement, Statement } from '../client';
import { setProjectValueStatement } from './entity-value';

type SetProjectPlaceParams = {
  readonly db: Database;
  readonly projectId: ProjectId;
  readonly kind: Project['kind'];
  readonly rootPath: string;
  readonly gitChoice: 'in-place' | null;
  readonly remoteUrl?: string | null;
  readonly purpose?: FolderPurpose;
  readonly droppedSettingKey?: string;
  readonly isRefusedWhenMounted?: boolean;
  readonly expected?: Pick<Project, 'kind' | 'rootPath'>;
};

export type ProjectPlaceOutcome = 'written' | 'mounted' | 'moved';

const MOUNTED = 'mounted';
const MOVED = 'moved';
const PROJECT_GONE = 'project-gone';

const gitChoiceStatement = ({
  projectId,
  gitChoice,
}: Pick<SetProjectPlaceParams, 'projectId' | 'gitChoice'>): PlainStatement =>
  gitChoice === null
    ? {
        sql: "DELETE FROM project_values WHERE project_id = ? AND key = 'folder.git'",
        params: [projectId],
      }
    : setProjectValueStatement({ projectId, key: 'folder.git', value: gitChoice });

export const setProjectPlace = async ({
  db,
  projectId,
  kind,
  rootPath,
  gitChoice,
  remoteUrl,
  purpose,
  droppedSettingKey,
  isRefusedWhenMounted = false,
  expected,
}: SetProjectPlaceParams): Promise<ProjectPlaceOutcome> => {
  const statements: ReadonlyArray<Statement> = [
    ...(expected === undefined
      ? []
      : [
          {
            sql: 'SELECT id FROM projects WHERE id = ? AND kind = ? AND root_path = ?',
            params: [projectId, expected.kind, expected.rootPath],
            abortWhen: 'noRows',
            abortCode: MOVED,
          } satisfies Statement,
        ]),
    ...(isRefusedWhenMounted
      ? [
          {
            sql: 'SELECT id FROM session_worktrees WHERE project_id = ? LIMIT 1',
            params: [projectId],
            abortWhen: 'rows',
            abortCode: MOUNTED,
          } satisfies Statement,
        ]
      : []),
    {
      sql: 'UPDATE projects SET kind = ?, root_path = ?, updated_at = ? WHERE id = ?',
      params: [kind, rootPath, Date.now(), projectId],
      abortWhen: 'noChanges',
      abortCode: PROJECT_GONE,
    },
    ...(remoteUrl === undefined
      ? []
      : [
          {
            sql: 'UPDATE projects SET remote_url = ? WHERE id = ?',
            params: [remoteUrl, projectId],
          },
        ]),
    gitChoiceStatement({ projectId, gitChoice }),
    ...(purpose === undefined
      ? []
      : [setProjectValueStatement({ projectId, key: 'folder.purpose', value: purpose })]),
    ...(droppedSettingKey === undefined
      ? []
      : [{ sql: 'DELETE FROM settings WHERE key = ?', params: [droppedSettingKey] }]),
  ];
  const outcome = await db.transaction({ statements });
  if (outcome.status === 'committed') {
    return 'written';
  }
  if (outcome.abortCode === MOUNTED) {
    return 'mounted';
  }
  if (outcome.abortCode === MOVED) {
    return 'moved';
  }
  throw new Error('This folder is no longer in a workspace');
};
