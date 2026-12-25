import type { CardView } from '../../cardViewOf';
import { useVoicePorts } from '../../hooks/useVoicePorts';
import { ConfirmAsk } from '../ConfirmAsk';
import { CardRows } from './CardRows';

type Props = {
  readonly view: Extract<CardView, { readonly kind: 'confirm' }>;
};

export const ConfirmBody = ({ view }: Props) => {
  const ports = useVoicePorts();
  const asking = (
    <ConfirmAsk
      planId={view.id}
      stepIndex={view.stepIndex}
      question={view.sentence}
      verb={view.verb}
      reason={view.reason}
      isShort
      ports={ports}
    />
  );
  return view.steps === undefined ? asking : <CardRows steps={view.steps} asking={asking} />;
};
