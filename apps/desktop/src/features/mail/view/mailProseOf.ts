export type MailProsePart = {
  readonly text: string;
  readonly url: string | null;
  readonly host: string | null;
};

type Params = { readonly text: string };

const LINK = /(https?:\/\/[^\s<>"')\]]{1,2000})/;

const proseHostOf = ({ text }: Params): string | null => {
  try {
    return new URL(text).host;
  } catch {
    return null;
  }
};

export const mailProseOf = ({ text }: Params): ReadonlyArray<ReadonlyArray<MailProsePart>> =>
  text
    .replaceAll('\r\n', '\n')
    .split(/\n{2,}/)
    .filter((paragraph) => paragraph.trim() !== '')
    .map((paragraph) =>
      paragraph
        .split(LINK)
        .filter((part) => part !== '')
        .map((part) => {
          const host = part.startsWith('http') ? proseHostOf({ text: part }) : null;
          return { text: part, url: host === null ? null : part, host };
        }),
    );
