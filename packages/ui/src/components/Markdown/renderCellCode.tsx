import type { ReactNode } from 'react';
import { Tooltip } from '../Tooltip';
import { pathSegmentsOf } from './pathSegmentsOf';
import type { PathTails } from './pathTailsOf';
import { wholeName } from './wholeName';
import { withSlashBreaks } from './withSlashBreaks';

const CELL_CODE_CLASS = 'text-code';

type Params = {
  readonly text: string;
  readonly key: string;
  readonly tails: PathTails;
};

export const renderCellCode = ({ text, key, tails }: Params): ReactNode => {
  const segments = pathSegmentsOf({ text });
  if (segments === null) {
    return (
      <code key={key} className={CELL_CODE_CLASS}>
        {withSlashBreaks({ text, isCode: true })}
      </code>
    );
  }
  const file = segments[segments.length - 1] ?? '';
  const tail = tails.get(text) ?? segments.length;
  const isCut = segments.length - tail > 1;
  const cut = isCut ? `${segments.slice(0, -tail).join('/')}/` : '';
  const folder = text.slice(cut.length, text.length - file.length);
  const code = (
    <code key={key} data-path="" className={CELL_CODE_CLASS}>
      {isCut ? (
        <span data-path-cut="" className="path-cut">
          {withSlashBreaks({ text: cut, isCode: true })}
        </span>
      ) : null}
      {isCut ? <wbr /> : null}
      <span className="text-muted-foreground">
        {withSlashBreaks({ text: folder, isCode: true })}
      </span>
      <wbr />
      {wholeName({ text: file })}
    </code>
  );
  return isCut ? (
    <Tooltip key={key} content={text}>
      {code}
    </Tooltip>
  ) : (
    code
  );
};
