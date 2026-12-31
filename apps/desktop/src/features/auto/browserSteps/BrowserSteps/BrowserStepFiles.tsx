import { Tooltip } from '@goodboy/ui';
import { MiddleText } from '../../../../shared/components/MiddleText';

type Props = {
  readonly files: ReadonlyArray<string>;
};

const SHOWN_FILES = 3;

const EXTENSION = /\.[^.]+$/;

export const BrowserStepFiles = ({ files }: Props) => {
  const shown = files.slice(0, SHOWN_FILES);
  const more = files.length - shown.length;
  return (
    <ul aria-label="Files" className="flex min-w-0 flex-col text-meta text-faint-foreground">
      {shown.map((file, index) => (
        <Tooltip key={`${index}:${file}`} content={file}>
          <li className="flex min-w-0">
            <MiddleText value={file} tail={EXTENSION} />
          </li>
        </Tooltip>
      ))}
      {more > 0 ? <li>{`and ${more} more`}</li> : null}
    </ul>
  );
};
