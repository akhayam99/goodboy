import type { Project } from '@goodboy/types';
import { withoutOutsidePaths } from '../../../shared/utils/withoutOutsidePaths';
import type { ToldFinding } from './bugLookTypes';

type Params = {
  readonly finding: ToldFinding;
  readonly projects: ReadonlyArray<Project>;
};

type TextParams = { readonly text: string | null };

type FolderParams = {
  readonly text: string;
  readonly folder: string;
  readonly name: string;
  readonly isBare?: boolean;
};

const HOME = /^\/(?:home|Users)\/[^/]{1,64}(?=\/)/;
const SIGN = /[.*+?^${}()|[\]\\]/g;

const withNamedFolder = ({ text, folder, name, isBare = false }: FolderParams): string => {
  const inside = isBare ? '|/' : '';
  const whole = `(?<![\\p{L}\\p{N}_-])${folder.replace(SIGN, '\\$&')}(?![\\p{L}\\p{N}_-]|\\.[\\p{L}\\p{N}]${inside})`;
  return text.replace(new RegExp(whole, 'gu'), () => name);
};

export const bugWithoutPathsOf = ({ finding, projects }: Params): ToldFinding => {
  const folders = projects
    .map(({ name, rootPath }) => ({ name, folder: rootPath }))
    .sort((one, other) => other.folder.length - one.folder.length);
  const homes = new Set(folders.flatMap(({ folder }) => HOME.exec(folder)?.[0] ?? []));
  const plainOf = ({ text }: TextParams): string | null => {
    if (text === null) {
      return null;
    }
    const named = folders.reduce((said, one) => withNamedFolder({ text: said, ...one }), text);
    const marked = [...homes].reduce(
      (said, folder) => withNamedFolder({ text: said, folder, name: `${folder}/`, isBare: true }),
      named,
    );
    return withoutOutsidePaths({ text: marked });
  };
  return {
    ...finding,
    cause: plainOf({ text: finding.cause }),
    proof: plainOf({ text: finding.proof }),
    unknown: plainOf({ text: finding.unknown }),
    lookedAt: plainOf({ text: finding.lookedAt }),
  };
};
