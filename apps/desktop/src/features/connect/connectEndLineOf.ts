import { connectEndDateOf } from './connectEndDateOf';

type Params = {
  readonly endsAt: string | null;
};

export const connectEndLineOf = ({ endsAt }: Params): string | null =>
  endsAt === null
    ? null
    : `Ends on ${connectEndDateOf({ endsAt })}. You hear about it a week before.`;
