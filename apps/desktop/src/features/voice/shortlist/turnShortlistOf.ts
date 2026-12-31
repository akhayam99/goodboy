import type { VoiceContext } from '@goodboy/core/voice';
import type { SessionId } from '@goodboy/types';
import { selectGridTool } from '../../../store/slices/drawer/selectGridTool';
import type { AppStore } from '../../../store/store';
import { askKeyOnScreenOf } from '../../commands/askKeyOnScreenOf';
import { leadEntries } from '../../commands/resolve/entries/leadEntries';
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

const HAND_OVER: ReadonlyArray<string> = ['lead.send', 'session.startRun', 'session.start'];
const PAGE_LINK = 'browser.openLink';
const OPEN_ASK = 'list.ask';
const OPEN_LOOK = 'list.look';
const NAMED_WORDS: ReadonlySet<string> = new Set([
  'session',
  'sessions',
  'sessione',
  'sessioni',
  'lead',
  'run',
  'workflow',
  'start',
  'avvia',
]);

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
    focusKinds: (context?.focus ?? []).flatMap(({ kind }) =>
      kind === 'task' ? ['record', kind] : [kind],
    ),
    names: snapTargetsOf({ state }),
  });
  const hasLead =
    sessionId !== null &&
    leadEntries({ state, now: Date.now() }).some((entry) => entry.sessionId === sessionId);
  const handOver =
    sessionId === null ? 'session.start' : hasLead ? 'lead.send' : 'session.startRun';
  const isNamed = wordsOf({ text: utterance }).some((word) => NAMED_WORDS.has(word.toLowerCase()));
  const kept = isNamed
    ? ranked
    : ranked.filter((tool) => !HAND_OVER.includes(tool) || tool === handOver);
  const askKey = askKeyOnScreenOf({ state });
  const isPageShown = selectGridTool({ state, kind: 'browser' }) !== null;
  const onScreen = [
    ...(isPageShown ? [PAGE_LINK] : []),
    ...(askKey === null ? [] : [OPEN_ASK]),
    ...(askKey?.startsWith('thread:') === true ? [OPEN_LOOK] : []),
  ];
  const listed = [...kept, ...onScreen.filter((tool) => !kept.includes(tool))];
  const before = (context?.turns.at(-1)?.tools ?? []).filter(
    (tool) => !listed.includes(tool) && commands.some((command) => command.id === tool),
  );
  const isOffered = listed.includes(handOver) || before.includes(handOver);
  return isOffered ? [...listed, ...before] : [...listed, ...before, handOver];
};
