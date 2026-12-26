type Params = { readonly text: string };

const MAX_TEXT = 4000;
const QUOTE_START =
  /^(?:>|On .{1,200} wrote:$|Il .{1,200} ha scritto:$|-{2,} ?(?:Original Message|Messaggio originale)|From: |Da: |-- $)/;

export const ownTextOf = ({ text }: Params): string => {
  const lines = text.slice(0, MAX_TEXT).split('\n');
  const quoteAt = lines.findIndex((line) => QUOTE_START.test(line));
  const own = quoteAt === -1 ? lines : lines.slice(0, quoteAt);
  return own.join('\n').trim();
};
