import { cn, tintClasses } from '@goodboy/ui';
import { NAMES } from '../../shared/utils/names';
import type { SentencePart } from './model/homeSentenceOf';

type Props = {
  readonly parts: ReadonlyArray<SentencePart>;
};

export const HomeSentence = ({ parts }: Props) => (
  <span data-home-sentence="">
    <span className="sr-only">{`${NAMES.home}. `}</span>
    {parts.map(({ text, tone }) => (
      <span key={text} className={cn(tone !== null && tintClasses(tone).text)}>
        {text}
      </span>
    ))}
  </span>
);
