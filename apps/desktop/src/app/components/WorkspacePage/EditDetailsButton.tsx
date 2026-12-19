import { Button } from '@goodboy/ui';
import { actionIntentOf } from '../../../features/actions/actionIntentOf';

type Props = {
  readonly onClick: () => void;
};

const LABEL = 'Edit details';

export const EditDetailsButton = ({ onClick }: Props) => (
  <Button variant="ghost" size="sm" intent={actionIntentOf({ verb: LABEL })} onClick={onClick}>
    {LABEL}
  </Button>
);
