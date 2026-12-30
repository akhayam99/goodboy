import type { VoiceFocusRef } from '@goodboy/types';
import { AnswerRefRow } from './AnswerRefRow';

type Props = {
  readonly refs: ReadonlyArray<VoiceFocusRef>;
};

export const AnswerRefs = ({ refs }: Props) =>
  refs.length === 0 ? null : (
    <div data-assistant-refs="" className="flex min-w-0 flex-col">
      {refs.map((item) => (
        <AnswerRefRow
          key={`${item.kind}:${item.id}`}
          item={item}
          isDated={
            item.kind === 'meeting' &&
            refs.some((other) => other.id !== item.id && other.label === item.label)
          }
        />
      ))}
    </div>
  );
