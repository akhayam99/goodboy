type Params = {
  readonly line: string;
};

type TeamCall = {
  readonly name: string;
  readonly rest: string;
};

const CALL = /(?:^|\s)(@(?:here|channel|everyone))(?!\w)/;

export const teamCallOf = ({ line }: Params): TeamCall | null => {
  const name = CALL.exec(line)?.[1];
  if (name === undefined) {
    return null;
  }
  return { name, rest: line.startsWith(name) ? line.slice(name.length).trim() : line };
};
