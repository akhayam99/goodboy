import { folderHasNoBranchesLineOf } from '@goodboy/core/auto';

type NameParams = Readonly<{
  name: string;
}>;

export const folderPlaceCopy = {
  inTheFolder: 'In the folder',
  onBranches: 'On branches',
  folderMissing: 'Folder missing',
  chooseFolder: 'Choose folder',
  hasNoBranches: folderHasNoBranchesLineOf,
  nowOnBranches: ({ name }: NameParams): string =>
    `${name} now works on branches. Send this work again.`,
  folderGone: ({ name }: NameParams): string =>
    `The folder of ${name} is gone. Choose it again, then retry.`,
} as const;
