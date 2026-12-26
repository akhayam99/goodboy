type Params = { readonly text: string };

const MAX_TEXT = 4000;
const DUE =
  /\b(?:by|before|due(?: on| by)?|until|entro(?: il)?|scadenza:?)\s{1,3}(today|tomorrow|monday|tuesday|wednesday|thursday|friday|saturday|sunday|\d{1,2} (?:january|february|march|april|may|june|july|august|september|october|november|december))\b/i;

export const mailDueOf = ({ text }: Params): string | null => {
  const found = DUE.exec(text.slice(0, MAX_TEXT))?.[1];
  if (found === undefined) {
    return null;
  }
  return found
    .split(' ')
    .map((word) => `${word.charAt(0).toUpperCase()}${word.slice(1).toLowerCase()}`)
    .join(' ');
};
