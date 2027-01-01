type Params = Readonly<{
  name: string;
}>;

export const folderHasNoBranchesLineOf = ({ name }: Params): string =>
  `${name} works in its folder and has no branches.`;
