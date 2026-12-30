type Params = {
  readonly left: string;
  readonly right: string;
};

type SoundParams = {
  readonly sound: string | undefined;
};

const VOWELS = 'aeiou';
const NEAR_PAIRS: ReadonlySet<string> = new Set(
  [
    'mn',
    'bp',
    'dt',
    'gk',
    'fv',
    'bv',
    'sx',
    'qx',
    'jq',
    'kq',
    'gj',
    'ae',
    'ei',
    'ou',
    'ao',
  ].flatMap((pair) => [pair, `${pair[1]}${pair[0]}`]),
);

const dropCostOf = ({ sound }: SoundParams): number =>
  sound !== undefined && VOWELS.includes(sound) ? 0.5 : 1;

const swapCostOf = ({ left, right }: Params): number => {
  if (left === right) {
    return 0;
  }
  return NEAR_PAIRS.has(`${left}${right}`) ? 0.5 : 1;
};

export const soundDistanceOf = ({ left, right }: Params): number => {
  let previous = [0];
  for (const sound of right) {
    previous.push((previous.at(-1) ?? 0) + dropCostOf({ sound }));
  }
  for (const leftSound of left) {
    const current = [(previous[0] ?? 0) + dropCostOf({ sound: leftSound })];
    for (let column = 1; column <= right.length; column += 1) {
      const rightSound = right[column - 1] ?? '';
      current.push(
        Math.min(
          (previous[column] ?? 0) + dropCostOf({ sound: leftSound }),
          (current[column - 1] ?? 0) + dropCostOf({ sound: rightSound }),
          (previous[column - 1] ?? 0) + swapCostOf({ left: leftSound, right: rightSound }),
        ),
      );
    }
    previous = current;
  }
  return previous[right.length] ?? 0;
};
