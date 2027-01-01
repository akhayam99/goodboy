import { ObjectOverflowMenu } from './components/ObjectOverflowMenu';
import type { WorkFolderActionTarget } from './types';

type Props = {
  readonly target: WorkFolderActionTarget;
};

export const WorkFolderMenu = ({ target }: Props) => (
  <ObjectOverflowMenu label={`More for ${target.facts.name}`} target={target} />
);
