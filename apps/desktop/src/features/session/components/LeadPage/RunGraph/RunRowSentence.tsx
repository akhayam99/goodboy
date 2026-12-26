import type { RowWord } from './rowWordOf';

type Props = {
  readonly word: RowWord;
  readonly sentence: string | null;
  readonly isDone: boolean;
};

export const RunRowSentence = ({ word, sentence, isDone }: Props) => {
  if (sentence === null) {
    return <span className={word.className}>{word.text}</span>;
  }
  if (isDone) {
    return sentence;
  }
  const isLedByWord = sentence.toLowerCase().startsWith(word.text.toLowerCase());
  return (
    <>
      <span className={word.className}>{isLedByWord ? word.text : `${word.text}: `}</span>
      {isLedByWord ? sentence.slice(word.text.length) : sentence}
    </>
  );
};
