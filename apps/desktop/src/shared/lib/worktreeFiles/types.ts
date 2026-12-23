export type WorktreeFilesSource = 'write' | 'poll';

export type WorktreeFilesChange = {
  readonly source: WorktreeFilesSource;
};

export type WorktreeFilesListener = (change: WorktreeFilesChange) => void;
