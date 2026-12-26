import type { RelatedMenu } from '../../actions/relatedMenu';
import type { MountActionTarget } from '../../actions/types';
import { ObjectOverflowMenu } from '../../actions/ObjectOverflowMenu';
import { ROW_MENU_TOOLTIP } from '../../actions/rowMenuTooltip';
import { mountRowMenuOf } from '../mountRowMenuOf';

type Props = {
  readonly target: MountActionTarget | null;
  readonly projectName: string;
  readonly branch: string;
  readonly related?: RelatedMenu | null;
};

export const MountRowMenuButton = ({ target, projectName, branch, related = null }: Props) =>
  target === null ? null : (
    <ObjectOverflowMenu
      target={target}
      label={`${projectName} · ${branch} actions`}
      tooltip={ROW_MENU_TOOLTIP}
      size="compact"
      onlyOf={mountRowMenuOf}
      hideWhenEmpty
      related={related}
    />
  );
