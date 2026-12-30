import type { Project, WorkspaceId } from '@goodboy/types';
import { isAbsolutePath } from '@goodboy/types/helpers';
import { fileLinkMatches } from '../../../shared/utils/fileLinkMatches';
import { isPathInside } from '../../../shared/utils/nativePath/isPathInside';

type Params = {
  readonly text: string;
  readonly projects: ReadonlyArray<Project>;
  readonly workspaceId: WorkspaceId;
};

type Folder = {
  readonly name: string;
  readonly root: string;
};

type PathParams = {
  readonly path: string;
  readonly folders: ReadonlyArray<Folder>;
};

export type AnswerFile = {
  readonly root: string;
  readonly path: string;
  readonly line: number;
};

export type AnswerPart = {
  readonly at: number;
  readonly text: string;
  readonly file: AnswerFile | null;
};

const filePlaceOf = ({ path, folders }: PathParams): Omit<AnswerFile, 'line'> | null => {
  if (isAbsolutePath({ path })) {
    const own = folders.find(({ root }) => isPathInside({ path, root }));
    return own === undefined ? null : { root: own.root, path };
  }
  const named = folders.find(({ name }) => path.startsWith(`${name}/`));
  if (named !== undefined) {
    return { root: named.root, path: path.slice(named.name.length + 1) };
  }
  const [only] = folders;
  return only === undefined || folders.length > 1 ? null : { root: only.root, path };
};

export const answerFilesOf = ({
  text,
  projects,
  workspaceId,
}: Params): ReadonlyArray<AnswerPart> => {
  const folders = projects
    .filter(
      (project) => project.workspaceId === workspaceId && project.disconnectedAt === undefined,
    )
    .map(({ name, rootPath }) => ({ name, root: rootPath }));
  const parts: Array<AnswerPart> = [];
  let cursor = 0;
  for (const { path, line, startIndex, endIndex } of fileLinkMatches({ text })) {
    const place = line === null ? null : filePlaceOf({ path, folders });
    if (place === null || line === null) {
      continue;
    }
    parts.push(
      { at: cursor, text: text.slice(cursor, startIndex), file: null },
      { at: startIndex, text: text.slice(startIndex, endIndex), file: { ...place, line } },
    );
    cursor = endIndex;
  }
  return [...parts, { at: cursor, text: text.slice(cursor), file: null }].filter(
    (part) => part.text !== '',
  );
};
