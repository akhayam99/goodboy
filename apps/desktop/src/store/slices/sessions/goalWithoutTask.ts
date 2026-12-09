type PatternParams = {
  readonly value: string;
};

const escapeForPattern = ({ value }: PatternParams): string =>
  value.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');

type Params = {
  readonly goal: string;
  readonly identifier: string;
};

export const goalWithoutTask = ({ goal, identifier }: Params): string =>
  goal
    .replace(/\[[^\]]*\]/g, ' ')
    .replace(new RegExp(escapeForPattern({ value: identifier }), 'gi'), ' ');
