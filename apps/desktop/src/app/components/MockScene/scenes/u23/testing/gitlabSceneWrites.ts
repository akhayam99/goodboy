type GitlabSceneWrite = {
  readonly command: string;
  readonly payload: unknown;
};

const writes: Array<GitlabSceneWrite> = [];

export const recordGitlabSceneWrite = ({ command, payload }: GitlabSceneWrite): void => {
  writes.push({ command, payload });
};

export const gitlabSceneWrites = (): ReadonlyArray<GitlabSceneWrite> => writes;

export const clearGitlabSceneWrites = (): void => {
  writes.length = 0;
};
