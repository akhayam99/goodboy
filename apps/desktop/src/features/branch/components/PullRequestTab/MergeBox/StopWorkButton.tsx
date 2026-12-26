import { useState } from 'react';
import { Button } from '@goodboy/ui';
import { actionButtonLookOf } from '../../../../actions/actionButtonLookOf';

type Props = {
  readonly onStop: () => Promise<void>;
};

const LOOK = actionButtonLookOf({ verb: 'stop', variant: 'secondary' });

export const StopWorkButton = ({ onStop }: Props) => {
  const [isStopping, setIsStopping] = useState(false);
  const stop = (): void => {
    setIsStopping(true);
    void onStop().finally(() => setIsStopping(false));
  };
  return (
    <Button
      size="sm"
      variant={LOOK.variant}
      intent={LOOK.intent}
      isBusy={isStopping}
      onClick={stop}
    >
      Stop
    </Button>
  );
};
