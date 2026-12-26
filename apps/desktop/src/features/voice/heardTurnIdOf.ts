import type { VoiceHeard } from '../../store/slices/voice/state';

type Params = {
  readonly heard: Pick<VoiceHeard, 'id' | 'answersTurnId'>;
};

export const heardTurnIdOf = ({ heard }: Params): string => heard.answersTurnId ?? heard.id;
