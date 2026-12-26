type Params = { readonly text: string };

const UNSEEN = /(?![\n\t])[\p{Cc}\p{Cf}]/gu;

export const cleanAnswerText = ({ text }: Params): string =>
  text
    .replace(/\r\n?/g, '\n')
    .replace(UNSEEN, '')
    .replace(/\n{3,}/g, '\n\n')
    .trim();
