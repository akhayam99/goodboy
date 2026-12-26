export type CodeFolderSearchCut = 'folders' | 'time';

export type FoundRepository = Readonly<{
  name: string;
  path: string;
  lastUsedAt: number | null;
}>;

export type FoundCodeFolder = Readonly<{
  path: string;
  lastUsedAt: number | null;
  repositories: ReadonlyArray<FoundRepository>;
}>;

export type CodeFolderSearch = Readonly<{
  lookedIn: ReadonlyArray<string>;
  folders: ReadonlyArray<FoundCodeFolder>;
  cut: CodeFolderSearchCut | null;
}>;
