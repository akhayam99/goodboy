import type { VoiceContext } from '@goodboy/core/voice';
import type { SessionId } from '@goodboy/types';
import type { AppStore } from '../../../store/store';
import type { AnyVoiceCommand } from '../../commands/voiceCommand';
import { snapTargetsOf } from '../snapTargetsOf';
import { voiceScreenOf } from '../voiceScreenOf';
import { shortlistOf } from './shortlistOf';

type Params = {
  readonly state: AppStore;
  readonly sessionId: SessionId | null;
  readonly commands: ReadonlyArray<AnyVoiceCommand>;
  readonly utterance: string;
  readonly context: VoiceContext | undefined;
};

export const turnShortlistOf = ({
  state,
  sessionId,
  commands,
  utterance,
  context,
}: Params): ReadonlyArray<string> =>
  shortlistOf({
    commands,
    utterance,
    place: voiceScreenOf({ state, sessionId }).place,
    isSessionOpen: sessionId !== null,
    focusKinds: (context?.focus ?? []).map((ref) => ref.kind),
    names: snapTargetsOf({ state }),
  });
