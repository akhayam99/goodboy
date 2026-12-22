import { useAppStore } from '../../../../store';
import { useIsVoiced } from '../../hooks/useIsVoiced';
import { SaidBubble } from './SaidBubble';

type Props = {
  readonly id: string;
};

export const SpokenTurn = ({ id }: Props) => {
  const said = useAppStore(
    (state) => state.voiceSpoken.find((spoken) => spoken.id === id)?.said ?? '',
  );
  const pendingWords = useAppStore(
    (state) => state.voiceSpoken.find((spoken) => spoken.id === id)?.pendingWords ?? 0,
  );
  const isFinal = useAppStore(
    (state) => state.voiceSpoken.find((spoken) => spoken.id === id)?.isFinal ?? true,
  );
  const isVoiced = useIsVoiced();
  return (
    <li
      data-testid="ask-turn"
      data-assistant-spoken={isFinal ? 'waiting' : 'arriving'}
      className="flex min-w-0 flex-col items-end gap-default"
    >
      <SaidBubble said={said} pendingWords={pendingWords} isFinal={isFinal} isVoiced={isVoiced} />
    </li>
  );
};
