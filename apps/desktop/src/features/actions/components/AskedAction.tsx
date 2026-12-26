import { useEffect, useRef } from 'react';
import { ArmedActionPopover } from '../../../shared/components/HeaderConfirm/ArmedActionPopover';
import type { ObjectTarget } from '../types';
import { useActionControls } from '../useActionControls';

type Props = {
  readonly target: ObjectTarget;
  readonly scopeKey: string;
  readonly actionId: string;
};

export const AskedAction = ({ target, scopeKey, actionId }: Props) => {
  const controls = useActionControls({ target, scopeKey });
  const latest = useRef({ trigger: controls.trigger, actionId });
  latest.current = { trigger: controls.trigger, actionId };

  useEffect(() => {
    latest.current.trigger({ actionId: latest.current.actionId });
  }, []);

  const confirming = controls.confirming;
  return (
    <ArmedActionPopover
      armed={confirming === null ? null : { action: confirming, run: () => controls.confirm() }}
      onClose={controls.cancel}
      trigger={() => <span aria-hidden className="fixed bottom-4 right-4 size-0" />}
    />
  );
};
