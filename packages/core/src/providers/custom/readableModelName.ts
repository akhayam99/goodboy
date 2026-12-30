import { withoutDirectionMarks } from './withoutDirectionMarks';

const UNNAMED = 'Unnamed model';

type Params = {
  readonly texts: ReadonlyArray<string>;
};

export const readableModelName = ({ texts }: Params): string =>
  texts.map((text) => withoutDirectionMarks({ text })).find((text) => text.trim() !== '') ??
  UNNAMED;
