import type { TeamReason } from './teamRowTypes';

type Params = {
  readonly text: string;
  readonly userId: string;
  readonly myGroupIds: ReadonlyArray<string>;
};

type NamedParams = {
  readonly text: string;
  readonly mark: string;
};

const isNamedIn = ({ text, mark }: NamedParams): boolean =>
  text.includes(`<${mark}>`) || text.includes(`<${mark}|`);

export const teamNamedWhyOf = ({
  text,
  userId,
  myGroupIds,
}: Params): Extract<TeamReason['why'], 'named' | 'group'> | null => {
  if (userId !== '' && isNamedIn({ text, mark: `@${userId}` })) {
    return 'named';
  }
  return myGroupIds.some((id) => isNamedIn({ text, mark: `!subteam^${id}` })) ? 'group' : null;
};
