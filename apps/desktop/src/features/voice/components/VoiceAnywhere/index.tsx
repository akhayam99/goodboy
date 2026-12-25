import type { ReactNode } from 'react';
import { useCardState } from '../../hooks/useCardState';
import { usePillView } from '../../hooks/usePillView';
import { PillBar } from './PillBar';

type Props = {
  readonly children: ReactNode;
};

export const VoiceAnywhere = ({ children }: Props) => {
  const { view: card } = useCardState();
  const view = usePillView({ isCardShown: card.kind !== 'none' });
  return (
    <PillBar view={view} card={card}>
      {children}
    </PillBar>
  );
};
