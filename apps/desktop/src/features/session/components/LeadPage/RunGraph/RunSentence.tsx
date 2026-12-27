import { SentenceWord } from '@goodboy/ui';
import type { TallyPart, WorkTarget } from '../../../work/workTallyOf';

type GoParams = {
  readonly wordKey: string;
  readonly targets: ReadonlyArray<WorkTarget>;
};

type Props = {
  readonly parts: ReadonlyArray<TallyPart>;
  readonly onGo: (params: GoParams) => void;
};

export const RunSentence = ({ parts, onGo }: Props) => (
  <p data-run-sentence="" className="min-w-0 text-title wrap-anywhere text-muted-foreground">
    {parts.map((part, index) =>
      part.kind === 'text' ? (
        <span key={`text:${index}`}>{part.text}</span>
      ) : (
        <SentenceWord
          key={part.key}
          tone={part.tone}
          onPress={() => onGo({ wordKey: part.key, targets: part.targets })}
        >
          {part.text}
        </SentenceWord>
      ),
    )}
  </p>
);
