type Params = { readonly label: string };

type AdaptParams = {
  readonly delta: number;
  readonly points: number;
  readonly isFirst: boolean;
};

const PREFIX = 'xn--';
const MAX_LABEL = 63;
const BASE = 36;
const T_MIN = 1;
const T_MAX = 26;
const MAX_POINT = 0x10ffff;

const biasOf = ({ delta, points, isFirst }: AdaptParams): number => {
  let rest = Math.floor(delta / (isFirst ? 700 : 2));
  rest += Math.floor(rest / points);
  let steps = 0;
  while (rest > ((BASE - T_MIN) * T_MAX) / 2) {
    rest = Math.floor(rest / (BASE - T_MIN));
    steps += BASE;
  }
  return steps + Math.floor(((BASE - T_MIN + 1) * rest) / (rest + 38));
};

const digitOf = ({ label }: Params): number => {
  const code = label.charCodeAt(0);
  if (code >= 48 && code <= 57) {
    return code - 22;
  }
  return code >= 97 && code <= 122 ? code - 97 : BASE;
};

export const punycodeLabelOf = ({ label }: Params): string => {
  if (!label.startsWith(PREFIX) || label.length > MAX_LABEL) {
    return label;
  }
  const encoded = label.slice(PREFIX.length);
  const split = encoded.lastIndexOf('-');
  const output = split > 0 ? Array.from(encoded.slice(0, split)) : [];
  let index = split > 0 ? split + 1 : 0;
  let point = 128;
  let position = 0;
  let bias = 72;
  while (index < encoded.length) {
    const start = position;
    let weight = 1;
    for (let step = BASE; ; step += BASE) {
      const digit = digitOf({ label: encoded.charAt(index) });
      index += 1;
      if (digit >= BASE) {
        return label;
      }
      position += digit * weight;
      const threshold = Math.min(Math.max(step - bias, T_MIN), T_MAX);
      if (digit < threshold) {
        break;
      }
      weight *= BASE - threshold;
    }
    const points = output.length + 1;
    bias = biasOf({ delta: position - start, points, isFirst: start === 0 });
    point += Math.floor(position / points);
    position %= points;
    if (point > MAX_POINT) {
      return label;
    }
    output.splice(position, 0, String.fromCodePoint(point));
    position += 1;
  }
  return output.join('');
};
