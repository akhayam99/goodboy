import type { VoiceFocusRef } from '@goodboy/types';
import { Chip } from '@goodboy/ui';
import { openFocusRef } from '../../openFocusRef';

type Props = {
  readonly refs: ReadonlyArray<VoiceFocusRef>;
};

export const AnswerRefs = ({ refs }: Props) =>
  refs.length === 0 ? null : (
    <div className="flex min-w-0 flex-wrap items-center gap-1">
      {refs.map((ref) => (
        <Chip
          key={`${ref.kind}:${ref.id}`}
          kind="reference"
          as="button"
          tone="neutral"
          label={ref.label}
          ariaLabel={`Open ${ref.label}`}
          onClick={() => openFocusRef({ ref })}
        />
      ))}
    </div>
  );
