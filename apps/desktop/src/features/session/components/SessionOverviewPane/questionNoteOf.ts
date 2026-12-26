type Params = {
  readonly asker: string | null;
  readonly age: string;
  readonly project: string | null;
  readonly isBlocking: boolean;
};

export const questionNoteOf = ({ asker, age, project, isBlocking }: Params): string => {
  const asks = `${asker ?? 'An agent'} asks`;
  const when = age === '' ? asks : `${asks}, ${age}`;
  if (!isBlocking) {
    return when;
  }
  return project === null
    ? `${when}. The work waits for this.`
    : `${when}. The work in ${project} waits for this.`;
};
