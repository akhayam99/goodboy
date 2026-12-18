import type { VoiceFocusRef } from '@goodboy/types';
import { Chip } from '@goodboy/ui';
import { useAppStore } from '../../../../store';
import { sessionPlace } from '../../../../store/slices/navigation/place';
import { brandId } from '@goodboy/types';
import type { SessionId } from '@goodboy/types';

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
          as={ref.kind === 'session' ? 'button' : 'span'}
          tone="neutral"
          label={ref.label}
          {...(ref.kind === 'session'
            ? {
                ariaLabel: `Open ${ref.label}`,
                onClick: () =>
                  useAppStore.getState().navigate({
                    to: sessionPlace({ sessionId: brandId<SessionId>({ value: ref.id }) }),
                  }),
              }
            : {})}
        />
      ))}
    </div>
  );
