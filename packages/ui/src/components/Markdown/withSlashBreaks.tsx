import { Fragment, type ReactNode } from 'react';
import { wholeName } from './wholeName';

const BREAK_RE = /(?<=[^\s/]\/)(?=[^\s/])/;

type Params = {
  readonly text: string;
  readonly isCode?: boolean;
};

export const withSlashBreaks = ({ text, isCode = false }: Params): ReactNode => {
  const pieces = text.split(BREAK_RE);
  if (pieces.length === 1) {
    return isCode ? wholeName({ text }) : text;
  }
  return pieces.map((piece, index) => (
    <Fragment key={index}>
      {isCode ? wholeName({ text: piece }) : piece}
      {index < pieces.length - 1 ? <wbr /> : null}
    </Fragment>
  ));
};
