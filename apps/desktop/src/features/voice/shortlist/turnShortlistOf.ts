import type { VoiceContext } from '@goodboy/core/voice';
import type { SessionId } from '@goodboy/types';
import type { AppStore } from '../../../store/store';
import { wordsOf } from '../../commands/resolve/wordsOf';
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

const SESSION_WORDS: ReadonlySet<string> = new Set(['session', 'sessions', 'sessione', 'sessioni']);

export const turnShortlistOf = ({
  state,
  sessionId,
  commands,
  utterance,
  context,
}: Params): ReadonlyArray<string> => {
  const ranked = shortlistOf({
    commands,
    utterance,
    place: voiceScreenOf({ state, sessionId }).place,
    isSessionOpen: sessionId !== null,
    focusKinds: (context?.focus ?? []).map((ref) => ref.kind),
    names: snapTargetsOf({ state }),
  });
  const isNewSessionSaid = wordsOf({ text: utterance }).some((word) =>
    SESSION_WORDS.has(word.toLowerCase()),
  );
  const listed =
    sessionId === null || isNewSessionSaid
      ? ranked
      : ranked.filter((tool) => tool !== 'session.start');
  const before = (context?.turns.at(-1)?.tools ?? []).filter(
    (tool) => !listed.includes(tool) && commands.some((command) => command.id === tool),
  );
  const handOver = sessionId === null ? 'session.start' : 'lead.send';
  const isOffered = listed.includes(handOver) || before.includes(handOver);
  return isOffered ? [...listed, ...before] : [...listed, ...before, handOver];
};
