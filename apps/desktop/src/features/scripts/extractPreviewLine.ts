import { commandLinesOf } from './commandLinesOf';

type Params = Readonly<{
  body: string;
}>;

export const extractPreviewLine = ({ body }: Params): string =>
  commandLinesOf({ body })[0] ?? 'empty script';
