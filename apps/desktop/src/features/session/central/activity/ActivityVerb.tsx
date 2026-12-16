import { Button } from '@goodboy/ui';
import { actionIntentOf } from '../../../actions/actionIntentOf';

type Props = {
  readonly label: string;
  readonly onClick: () => void;
  readonly isAnswer?: boolean;
};

export const ActivityVerb = ({ label, onClick, isAnswer = false }: Props) => (
  <Button
    variant={isAnswer ? 'secondary' : 'quiet'}
    size="sm"
    intent={actionIntentOf({ verb: label })}
    onClick={onClick}
  >
    {label}
  </Button>
);
