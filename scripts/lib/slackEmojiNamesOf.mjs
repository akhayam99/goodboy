const NAME_PATTERN = /^[a-z0-9_+'-]{1,80}$/;
const UNIFIED_PATTERN = /^[0-9A-F]{2,6}(?:-[0-9A-F]{2,6})*$/;

const characterOf = ({ unified }) => {
  if (!UNIFIED_PATTERN.test(unified)) {
    throw new Error(`${unified} is not a list of code points`);
  }
  return String.fromCodePoint(...unified.split('-').map((point) => Number.parseInt(point, 16)));
};

export const slackEmojiNamesOf = ({ entries }) => {
  const characters = new Map();
  entries.forEach((entry) => {
    const character = characterOf({ unified: entry.unified });
    entry.short_names.forEach((name) => {
      if (!NAME_PATTERN.test(name)) {
        throw new Error(`${name} is not an emoji name`);
      }
      if (characters.has(name)) {
        throw new Error(`${name} names two emoji`);
      }
      characters.set(name, character);
    });
  });
  return Object.fromEntries(
    [...characters].sort(([left], [right]) => {
      if (left === right) {
        return 0;
      }
      return left < right ? -1 : 1;
    }),
  );
};
