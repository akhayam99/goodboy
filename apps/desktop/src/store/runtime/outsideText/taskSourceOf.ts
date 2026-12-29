type Params = {
  readonly identifier: string;
};

const MAX_IDENTIFIER = 60;
const PLAIN = /^[\w#/.:-]+$/;

export const taskSourceOf = ({ identifier }: Params): string => {
  const shown = identifier.trim();
  return shown.length <= MAX_IDENTIFIER && PLAIN.test(shown)
    ? `the task ${shown}`
    : 'the linked task';
};
