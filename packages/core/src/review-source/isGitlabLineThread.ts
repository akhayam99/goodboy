export type GitlabNotePosition = Readonly<{
  newPath: string | null;
  oldPath: string | null;
  newLine: number | null;
  oldLine: number | null;
}>;

type Params = Readonly<{
  notes: ReadonlyArray<Readonly<{ position: GitlabNotePosition | null }>>;
}>;

export const isGitlabLineThread = ({ notes }: Params): boolean =>
  notes.some(({ position }) => (position?.newPath ?? position?.oldPath ?? '') !== '');
