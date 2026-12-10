import { Button, KeyHint } from '@goodboy/ui';
import type { ToastAction } from './types';

type Props = {
  readonly action: ToastAction;
  readonly onDone: () => void;
};

export const ToastActionButton = ({ action, onDone }: Props) => (
  <Button
    size="xs"
    variant={action.variant ?? 'ghost'}
    intent={action.intent}
    onClick={() => {
      action.onClick();
      if (action.isKeptOpen !== true) {
        onDone();
      }
    }}
  >
    {action.label}
    {action.hint !== undefined && <KeyHint keys={action.hint} />}
  </Button>
);
