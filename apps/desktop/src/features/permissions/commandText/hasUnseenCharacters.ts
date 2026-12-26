import { commandPartsOf } from './commandPartsOf';

type Params = {
  readonly text: string;
};

export const hasUnseenCharacters = ({ text }: Params): boolean =>
  text
    .split('\n')
    .some((line) =>
      commandPartsOf({ line }).some((part) => part.kind === 'mark' && part.isWarning),
    );
