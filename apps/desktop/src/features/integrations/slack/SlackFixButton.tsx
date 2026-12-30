import { Button } from '@goodboy/ui';
import type { Ref } from 'react';
import { usePressed } from '../../../shared/hooks/usePressed';
import { SLACK_FIX_LABELS } from './SLACK_FIX_LABELS';
import type { SlackFix, SlackMendParams } from './slackRefusalTypes';

type Props = {
  readonly fix: SlackFix;
  readonly variant: 'primary' | 'secondary';
  readonly ref?: Ref<HTMLButtonElement>;
  readonly onMend: (params: SlackMendParams) => void;
  readonly onOpen: () => Promise<void>;
};

export const SlackFixButton = ({ fix, variant, ref, onMend, onOpen }: Props) => {
  const { pressedKey, press } = usePressed();
  const answer = async (): Promise<void> => {
    if (fix === 'open-in-slack') {
      await onOpen();
      return;
    }
    onMend({ fix });
  };
  return (
    <Button
      {...(ref !== undefined && { ref })}
      size="sm"
      variant={variant}
      isBusy={pressedKey === 'fix'}
      onClick={() => void press({ key: 'fix', task: answer })}
    >
      {SLACK_FIX_LABELS[fix]}
    </Button>
  );
};
