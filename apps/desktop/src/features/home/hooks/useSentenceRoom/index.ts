import { useEffect, useLayoutEffect, useState, type RefCallback } from 'react';
import { SENTENCE_ROOMS, type SentenceRoom } from '../../model/restSentenceOf';

type Params = {
  readonly text: string;
};

type Fit = Readonly<{
  text: string;
  width: number;
  step: number;
}>;

type SentenceFit = Readonly<{
  sentenceRef: RefCallback<HTMLParagraphElement>;
  room: SentenceRoom;
}>;

const LINE_LIMIT = 4;
const LINE_PX = 32;

export const useSentenceRoom = ({ text }: Params): SentenceFit => {
  const [sentence, setSentence] = useState<HTMLParagraphElement | null>(null);
  const [fit, setFit] = useState<Fit>({ text, width: 0, step: 0 });
  if (fit.text !== text) {
    setFit({ ...fit, text, step: 0 });
  }
  useLayoutEffect(() => {
    if (sentence === null || fit.step >= SENTENCE_ROOMS.length - 1) {
      return;
    }
    const linePx = Number.parseFloat(getComputedStyle(sentence).lineHeight);
    const lines = sentence.offsetHeight / (Number.isFinite(linePx) ? linePx : LINE_PX);
    if (Math.round(lines) > LINE_LIMIT) {
      setFit((previous) => ({ ...previous, step: previous.step + 1 }));
    }
  }, [fit, sentence]);
  useEffect(() => {
    if (sentence === null || typeof ResizeObserver === 'undefined') {
      return undefined;
    }
    const observer = new ResizeObserver(() => {
      const width = sentence.offsetWidth;
      setFit((previous) => (previous.width === width ? previous : { ...previous, width, step: 0 }));
    });
    observer.observe(sentence);
    return () => observer.disconnect();
  }, [sentence]);
  return { sentenceRef: setSentence, room: SENTENCE_ROOMS[fit.step] ?? 'full' };
};
