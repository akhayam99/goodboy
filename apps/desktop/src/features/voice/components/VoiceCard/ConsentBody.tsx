import type { CardView } from '../../cardViewOf';
import { useVoicePorts } from '../../hooks/useVoicePorts';
import { TurnConsent } from '../TurnConsent';

type Props = {
  readonly view: Extract<CardView, { readonly kind: 'consent' }>;
};

export const ConsentBody = ({ view }: Props) => {
  const ports = useVoicePorts();
  return (
    <div className="flex min-w-0 flex-col gap-default">
      <p className="text-prose text-foreground">{view.sentence}</p>
      <TurnConsent item={view.item} turnId={view.id} ports={ports} />
    </div>
  );
};
