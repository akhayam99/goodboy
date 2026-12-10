import { useState } from 'react';
import { Button } from '@goodboy/ui';
import { actionButtonLookOf } from '../../../actions/actionButtonLookOf';
import { useAppStore } from '../../../../store';
import { sampledBirthIdOf } from '../../../../store/slices/monitoring/sampledBirthIdOf';

type Props = {
  readonly pid: number;
  readonly name: string;
  readonly onClose: () => void;
};

export const ForceStopStrip = ({ pid, name, onClose }: Props) => {
  const stopProcess = useAppStore((state) => state.stopProcess);
  const [birthId] = useState(() =>
    sampledBirthIdOf({ snapshot: useAppStore.getState().monitorSnapshot, pid }),
  );

  const force = (): void => {
    onClose();
    void stopProcess({ pid, isForced: true, birthId });
  };

  return (
    <div
      role="group"
      aria-label={`Force stop ${name}`}
      className="relative z-10 flex flex-wrap items-center justify-between gap-tight px-inset pb-inset text-meta"
    >
      <span className="min-w-0 text-muted-foreground">
        Force stop ends it at once, without letting it save or clean up.
      </span>
      <span className="flex shrink-0 items-center gap-tight">
        <Button
          size="xs"
          {...actionButtonLookOf({ verb: 'Force stop', variant: 'secondary' })}
          onClick={force}
        >
          Force stop
        </Button>
        <Button size="xs" variant="ghost" onClick={onClose}>
          Keep running
        </Button>
      </span>
    </div>
  );
};
