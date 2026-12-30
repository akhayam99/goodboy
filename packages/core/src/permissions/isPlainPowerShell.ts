type Params = {
  readonly command: string;
};

const ACTS: ReadonlySet<string> = new Set([
  ';',
  '|',
  '&',
  '<',
  '>',
  '$',
  '@',
  '`',
  '(',
  ')',
  '{',
  '}',
  '\n',
  '\r',
]);

const ENCODED_FLAGS: ReadonlyArray<string> = ['-ec', '-enc'];

export const isPlainPowerShell = ({ command }: Params): boolean => {
  const words = command.toLowerCase().split(/\s/);
  return (
    ![...command].some((character) => ACTS.has(character)) &&
    !words.some((word) => ENCODED_FLAGS.some((flag) => word.startsWith(flag)))
  );
};
