type Params = {
  readonly text: string;
};

type InsideParams = {
  readonly inside: string;
};

const MOST_LAYERS = 8;
const CROWDS: ReadonlySet<string> = new Set(['everyone', 'channel', 'here']);
const GROUP = 'subteam^';
const NAMELESS_GROUP = 'the group';
const MENTION = /<!([^<>\n]*)>/g;

const plainWordsOf = ({ inside }: InsideParams): string | null => {
  const bar = inside.indexOf('|');
  const target = bar === -1 ? inside : inside.slice(0, bar);
  if (CROWDS.has(target)) {
    return target;
  }
  if (!target.startsWith(GROUP)) {
    return null;
  }
  const name = bar === -1 ? '' : inside.slice(bar + 1).replace(/^@+/, '');
  return name === '' ? NAMELESS_GROUP : name;
};

const withoutOneLayer = ({ text }: Params): string =>
  text.replace(MENTION, (whole: string, inside: string) => plainWordsOf({ inside }) ?? whole);

export const harmlessMentionsOf = ({ text }: Params): string => {
  let plain = text;
  for (let layer = 0; layer < MOST_LAYERS; layer += 1) {
    const next = withoutOneLayer({ text: plain });
    if (next === plain) {
      return plain;
    }
    plain = next;
  }
  return plain.replaceAll('<!', '&lt;!');
};
