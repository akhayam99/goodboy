type Params = { readonly text: string };

const LOOKALIKES: ReadonlyMap<string, string> = new Map([
  ['0', 'o'],
  ['1', 'l'],
  ['i', 'l'],
  ['|', 'l'],
  ['3', 'e'],
  ['4', 'a'],
  ['5', 's'],
  ['7', 't'],
  ['8', 'b'],
  ['$', 's'],
  ['а', 'a'],
  ['е', 'e'],
  ['о', 'o'],
  ['р', 'p'],
  ['с', 'c'],
  ['х', 'x'],
  ['у', 'y'],
  ['і', 'l'],
  ['ј', 'j'],
  ['ѕ', 's'],
  ['ӏ', 'l'],
  ['ԁ', 'd'],
  ['ո', 'n'],
  ['ɡ', 'g'],
  ['ı', 'l'],
  ['ℓ', 'l'],
  ['α', 'a'],
  ['ι', 'l'],
  ['κ', 'k'],
  ['ν', 'v'],
  ['ο', 'o'],
  ['ρ', 'p'],
  ['υ', 'u'],
]);
const UNSEEN = /[\p{M}\p{Cf}]/gu;

export const mailSkeletonOf = ({ text }: Params): string =>
  Array.from(
    text.normalize('NFKD').toLowerCase().replace(UNSEEN, ''),
    (sign) => LOOKALIKES.get(sign) ?? sign,
  )
    .join('')
    .replaceAll('rn', 'm')
    .replaceAll('vv', 'w');
