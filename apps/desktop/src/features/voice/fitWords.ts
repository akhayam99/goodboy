type Params = {
  readonly text: string;
  readonly room: number;
};

export const fitWords = ({ text, room }: Params): string => {
  if (text.length <= room) {
    return text;
  }
  if (room <= 0) {
    return '';
  }
  const cut = text.slice(0, room);
  const isWholeWord = /^\s/u.test(text.slice(room));
  const words = isWholeWord ? cut : cut.replace(/\S+$/u, '');
  return words.trimEnd();
};
