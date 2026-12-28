import { pathTailsOf } from './pathTailsOf';
import { renderPathList } from './renderPathList';

type Props = {
  readonly paths: ReadonlyArray<string>;
  readonly label: string;
};

export const PathList = ({ paths, label }: Props) => (
  <div role="group" aria-label={label} className="min-w-0 text-ui text-foreground wrap-anywhere">
    {renderPathList({ paths, keyPrefix: 'path', tails: pathTailsOf({ texts: paths }) })}
  </div>
);
