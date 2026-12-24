import type { CardView } from '../../../../../../features/voice/cardViewOf';
import { VoiceCard } from '../../../../../../features/voice/components/VoiceCard';
import { useCardPlace } from '../../../../../../features/voice/hooks/useCardPlace';

type Props = {
  readonly view: CardView;
};

const noop = (): void => undefined;

export const PlacedVoiceCard = ({ view }: Props) => {
  const place = useCardPlace();
  if (place === null) {
    return null;
  }
  return (
    <div className="fixed" style={{ right: place.right, bottom: place.bottom }}>
      <VoiceCard view={view} onClose={noop} onOpen={noop} />
    </div>
  );
};
