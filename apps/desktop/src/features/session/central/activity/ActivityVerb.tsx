import { Button } from '@goodboy/ui';
import { actionIntentOf } from '../../../actions/actionIntentOf';

type Props = {
  readonly label: string;
  readonly onClick: () => void;
  readonly isFlush?: boolean;
};

export const ActivityVerb = ({ label, onClick, isFlush = false }: Props) => (
  <Button
    variant="quiet"
    isFlush={isFlush}
    size="sm"
    intent={actionIntentOf({ verb: label })}
    onClick={onClick}
  >
    {label}
  </Button>
);
