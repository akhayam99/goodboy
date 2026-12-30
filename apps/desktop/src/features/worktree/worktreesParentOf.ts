import { joinPath } from '../../shared/utils/nativePath/joinPath';

type Params = {
  readonly rootPath: string;
};

export const worktreesParentOf = ({ rootPath }: Params): string =>
  joinPath({ base: rootPath, parts: ['.goodboy', 'worktrees'] });
