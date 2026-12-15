import { Button } from '@goodboy/ui';
import { actionIntentOf } from '../../../actions/actionIntentOf';

type Props = {
  readonly label: string;
  readonly onClick: () => void;
};

export const ActivityVerb = ({ label, onClick }: Props) => (
  <Button variant="secondary" size="sm" intent={actionIntentOf({ verb: label })} onClick={onClick}>
    {label}
  </Button>
);
