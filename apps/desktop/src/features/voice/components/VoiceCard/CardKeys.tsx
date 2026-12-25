import { useAppStore } from '../../../../store';
import type { CardView } from '../../cardViewOf';
import { closeCard } from '../../closeCard';
import { useAssistantKeys } from '../../hooks/useAssistantKeys';
import { useCardEscape } from '../../hooks/useCardEscape';
import { useVoicePorts } from '../../hooks/useVoicePorts';
import { openChoiceTurnIdOf } from '../../openChoiceTurnIdOf';
import { planHereOf } from '../../planHereOf';

type Props = {
  readonly view: CardView;
};

export const CardKeys = ({ view }: Props) => {
  const plan = useAppStore((state) => planHereOf({ state }));
  const openChoiceTurnId = useAppStore((state) => openChoiceTurnIdOf({ state }));
  const ports = useVoicePorts();
  useAssistantKeys({ plan, openChoiceTurnId, ports });
  useCardEscape({
    onEscape: () => closeCard({ getState: useAppStore.getState, view }),
    isActive: true,
    isBase: false,
  });
  return null;
};
