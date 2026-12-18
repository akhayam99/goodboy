import { Fragment } from 'react';
import type { VoicePorts } from '../../../commands/voicePorts';
import { useAppStore } from '../../../../store';
import { dayKeyOf } from '../../dayKeyOf';
import { useVoiceTurn } from '../../hooks/useVoiceTurn';
import { ASSISTANT_NAME } from '../../ASSISTANT_NAME';
import { WatchTurn } from '../Watches/WatchTurn';
import { DayLine } from './DayLine';
import { TurnItems } from './TurnItems';
import { UserTurn } from './UserTurn';

type Props = {
  readonly id: string;
  readonly previousId: string | null;
  readonly ports: VoicePorts;
};

export const AssistantTurn = ({ id, previousId, ports }: Props) => {
  const turn = useVoiceTurn({ id });
  const isNewDay = useAppStore((state) => {
    const here = dayKeyOf({ at: state.voiceTurns[id]?.createdAt });
    const before =
      previousId === null ? null : dayKeyOf({ at: state.voiceTurns[previousId]?.createdAt });
    return here !== before;
  });
  const placeLabel = useAppStore((state) => {
    const here = state.voiceTurns[id]?.place.label ?? '';
    const before = previousId === null ? '' : (state.voiceTurns[previousId]?.place.label ?? '');
    return here !== '' && here !== before ? here : null;
  });
  if (turn === undefined) {
    return null;
  }
  return (
    <Fragment>
      {isNewDay ? <DayLine at={turn.createdAt} /> : null}
      <li
        data-testid="ask-turn"
        data-assistant-turn={turn.status}
        className="flex min-w-0 flex-col gap-default"
      >
        {turn.origin === 'user' ? <UserTurn turn={turn} placeLabel={placeLabel} /> : null}
        {turn.origin === 'watch' ? <WatchTurn id={id} /> : null}
        <section aria-label={ASSISTANT_NAME} className="flex min-w-0 flex-col gap-default">
          <TurnItems turn={turn} ports={ports} />
        </section>
      </li>
    </Fragment>
  );
};
