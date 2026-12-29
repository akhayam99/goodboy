import type { TeamPersonFace, TeamWords } from './teamWordsTypes';

type Params = {
  readonly person: {
    readonly userId: string | null;
    readonly robotName: string | null;
    readonly isRobot: boolean;
  };
  readonly words: TeamWords;
};

export type TeamFace = TeamPersonFace & {
  readonly isRobot: boolean;
};

export const teamFaceOf = ({ person, words }: Params): TeamFace => {
  const known = person.userId === null ? undefined : words.people.get(person.userId);
  const unknownName = person.isRobot ? 'An app' : 'Someone';
  return {
    name: person.robotName ?? known?.name ?? unknownName,
    avatarUrl: known?.avatarUrl ?? null,
    isRobot: person.isRobot,
  };
};
