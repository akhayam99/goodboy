import type { MailMacPane } from '@goodboy/types';
import { Button, FieldError, formatError } from '@goodboy/ui';
import { useId, useState } from 'react';
import { mailCommands } from '../mailCommands';

type Props = {
  readonly pane: MailMacPane;
  readonly label: string;
  readonly emphasis: 'primary' | 'secondary';
};

export const MailMacSettingsButton = ({ pane, label, emphasis }: Props) => {
  const [isOpening, setIsOpening] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const id = useId();

  const open = async (): Promise<void> => {
    setIsOpening(true);
    setError(null);
    try {
      await mailCommands.macSettings({ pane });
    } catch (failure) {
      setError(formatError(failure));
    } finally {
      setIsOpening(false);
    }
  };

  return (
    <div className="flex min-w-0 flex-col gap-tight">
      <Button
        size="sm"
        variant={emphasis}
        isBusy={isOpening}
        busyLabel="Opening"
        onClick={() => void open()}
      >
        {label}
      </Button>
      <FieldError id={`${id}-error`} error={error} />
    </div>
  );
};
