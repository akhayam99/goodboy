import { UserText } from '../../../chat/UserText';
import type { VoiceTurnEntry } from '../../../../store/slices/voice/state';
import { PlaceLine } from './PlaceLine';
import { VoiceTag } from '../VoiceTag';

type Props = {
  readonly turn: VoiceTurnEntry;
  readonly placeLabel: string | null;
};

export const UserTurn = ({ turn, placeLabel }: Props) => (
  <div className="flex min-w-0 flex-col gap-1" data-assistant-user="">
    <UserText text={turn.said} at={turn.createdAt} />
    <div className="flex min-w-0 items-center justify-end gap-1 text-meta text-faint-foreground">
      {turn.source === 'typed' ? (
        <VoiceTag source="typed" language={null} />
      ) : (
        turn.languages.map((language) => (
          <VoiceTag key={language} source={turn.source} language={language} />
        ))
      )}
      {placeLabel === null ? null : <PlaceLine place={turn.place} label={placeLabel} />}
    </div>
  </div>
);
