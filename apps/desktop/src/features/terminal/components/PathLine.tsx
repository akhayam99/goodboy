import { Tooltip } from '@goodboy/ui';
import { MiddleText } from '../../../shared/components/MiddleText';
import { tildePath } from '../../../shared/components/NewWorkspaceForm/tildePath';
import { useHomeFolder } from '../../../shared/hooks/useHomeFolder';
import { pathTail } from '../pathTail';

type Props = {
  readonly path: string;
};

export const PathLine = ({ path }: Props) => {
  const home = useHomeFolder();
  const shown = tildePath({ path, home });
  return (
    <Tooltip content={shown} anchorClassName="flex min-w-0">
      <span className="flex min-w-0 font-mono text-meta text-muted-foreground">
        <MiddleText value={shown} tail={pathTail({ path: shown })} />
      </span>
    </Tooltip>
  );
};
