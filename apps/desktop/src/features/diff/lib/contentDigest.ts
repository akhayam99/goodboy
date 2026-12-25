const FIRST_SEED = 0xdeadbeef;
const SECOND_SEED = 0x41c6ce57;
const FIRST_FACTOR = 0x9e3779b1;
const SECOND_FACTOR = 0x5f356495;
const HEX = 16;
const HEX_WIDTH = 8;

type Params = {
  readonly text: string;
};

export const contentDigest = ({ text }: Params): string => {
  let first = FIRST_SEED;
  let second = SECOND_SEED;
  for (let index = 0; index < text.length; index += 1) {
    const code = text.charCodeAt(index);
    first = Math.imul(first ^ code, FIRST_FACTOR);
    first ^= first >>> 15;
    second = Math.imul(second ^ code, SECOND_FACTOR);
    second ^= second >>> 13;
  }
  return [first, second]
    .map((half) => (half >>> 0).toString(HEX).padStart(HEX_WIDTH, '0'))
    .join('');
};
