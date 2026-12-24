import { UserText } from '../../../chat/UserText';
import type { VoiceTurnEntry } from '../../../../store/slices/voice/state';

type Props = {
  readonly turn: VoiceTurnEntry;
};

export const UserTurn = ({ turn }: Props) => {
  const heard = turn.items.find((item) => item.kind === 'heard');
  return (
    <div className="flex min-w-0 flex-col" data-assistant-user="">
      <UserText
        isPlain
        text={turn.said}
        at={turn.createdAt}
        {...(heard?.kind === 'heard' ? { plainNote: `Heard as “${heard.raw}”` } : {})}
      />
    </div>
  );
};
