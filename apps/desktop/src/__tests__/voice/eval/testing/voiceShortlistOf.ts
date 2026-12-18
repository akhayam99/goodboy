import { phrasesOf } from '../../../../features/commands/fastLane/phrasesOf';
import { foldOf } from '../../../../features/commands/fastLane/foldOf';
import { NOUN_KINDS } from '../../../../features/commands/resolve/nounKinds';
import { STOP_WORDS } from '../../../../features/commands/resolve/stopWords';
import type { AnyVoiceCommand } from '../../../../features/commands/voiceCommand';
import { COMMAND_SUMMARIES } from '../../../../features/voice/commandSummaries';

type Params = {
  readonly commands: ReadonlyArray<AnyVoiceCommand>;
  readonly text: string;
  readonly area: string | null;
};

type TextParams = {
  readonly text: string;
};

type CommandParams = {
  readonly command: AnyVoiceCommand;
};

type StemParams = {
  readonly stem: string;
};

type Scored = {
  readonly command: AnyVoiceCommand;
  readonly score: number;
};

const SHORTLIST_SIZE = 30;
const STEM_LENGTH = 5;
const AREA_BONUS = 0.5;
const KIND_BONUS = 1;
const ALWAYS: ReadonlySet<string> = new Set([
  'ask.status',
  'ask.needsMe',
  'ask.running',
  'session.open',
  'session.start',
  'session.create',
  'place.open',
  'lead.send',
  'agent.message',
]);
const SPLIT = /[\s'’.,;:!?/()-]+/u;
const CAMEL = /([a-z])([A-Z])/gu;

const stemsOf = ({ text }: TextParams): ReadonlyArray<string> =>
  text
    .replace(CAMEL, '$1 $2')
    .split(SPLIT)
    .map((word) => foldOf({ text: word }))
    .filter((word) => word.length > 1 && !STOP_WORDS.has(word))
    .map((word) => word.slice(0, STEM_LENGTH));

const bagCache = new WeakMap<AnyVoiceCommand, ReadonlySet<string>>();

const bagOf = ({ command }: CommandParams): ReadonlySet<string> => {
  const cached = bagCache.get(command);
  if (cached !== undefined) {
    return cached;
  }
  const kinds = new Set(Object.values(command.args).map((spec) => spec.kind));
  const nouns = Object.entries(NOUN_KINDS)
    .filter(([, nounKinds]) => nounKinds.some((kind) => kinds.has(kind)))
    .map(([noun]) => noun);
  const text = [
    command.id,
    COMMAND_SUMMARIES[command.id] ?? '',
    ...nouns,
    ...phrasesOf({ phrases: command.phrases }),
  ].join(' ');
  const bag = new Set(stemsOf({ text }));
  bagCache.set(command, bag);
  return bag;
};

export const voiceShortlistOf = ({
  commands,
  text,
  area,
}: Params): ReadonlyArray<AnyVoiceCommand> => {
  const said = [...new Set(stemsOf({ text }))];
  const named = new Set(
    text.split(SPLIT).flatMap((word) => NOUN_KINDS[foldOf({ text: word })] ?? []),
  );
  const bags = commands.map((command) => bagOf({ command }));
  const weightOf = ({ stem }: StemParams): number => {
    const seen = bags.filter((bag) => bag.has(stem)).length;
    return seen === 0 ? 0 : Math.log((1 + commands.length) / seen);
  };
  const weights = new Map(said.map((stem) => [stem, weightOf({ stem })]));
  const scored: Array<Scored> = commands.map((command, index) => {
    const bag = bags[index] ?? new Set<string>();
    const overlap = said.reduce(
      (sum, stem) => sum + (bag.has(stem) ? (weights.get(stem) ?? 0) : 0),
      0,
    );
    const isNamedKind = Object.values(command.args).some((spec) => named.has(spec.kind));
    const isArea = area !== null && command.area.startsWith(area);
    return {
      command,
      score:
        overlap +
        (isArea && overlap > 0 ? AREA_BONUS : 0) +
        (isNamedKind && overlap > 0 ? KIND_BONUS : 0),
    };
  });
  const top = scored
    .filter((item) => item.score > 0)
    .sort((left, right) => right.score - left.score)
    .slice(0, SHORTLIST_SIZE)
    .map((item) => item.command);
  const kept = new Set(top.map((command) => command.id));
  return [...top, ...commands.filter((command) => ALWAYS.has(command.id) && !kept.has(command.id))];
};
