import { ObjectOverflowMenu } from '../../../actions/ObjectOverflowMenu';

type Props = {
  readonly name: string;
  readonly onEdit: () => void;
  readonly onDelete: () => void;
};

export const RunMenuRowMenu = ({ name, onEdit, onDelete }: Props) => (
  <ObjectOverflowMenu
    label={`More actions for ${name}`}
    size="compact"
    target={{ kind: 'savedCommand', name, onEdit, onDelete }}
  />
);
