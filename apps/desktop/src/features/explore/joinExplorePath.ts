type Params = {
  readonly root: string;
  readonly relPath: string;
};

export const joinExplorePath = ({ root, relPath }: Params): string => {
  if (relPath === '') {
    return root;
  }
  if (root.endsWith('/') || root.endsWith('\\')) {
    return `${root}${relPath}`;
  }
  return `${root}/${relPath}`;
};
