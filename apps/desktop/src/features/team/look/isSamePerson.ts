type SlackPerson = {
  readonly teamId: string;
  readonly userId: string;
};

type Params = {
  readonly one: SlackPerson | undefined;
  readonly other: SlackPerson | null;
};

export const isSamePerson = ({ one, other }: Params): boolean =>
  one !== undefined && other !== null && one.teamId === other.teamId && one.userId === other.userId;
