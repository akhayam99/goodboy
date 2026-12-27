import type { WorkspaceId } from '@goodboy/types';
import { SessionKickoff } from '../session/startSurfaces';
import { START_KIND_COPY } from '../session/startKind/startKindCopy';
import type { useStartOpen } from './hooks/useStartOpen';
import { StartMicrophone } from './StartMicrophone';

type Props = {
  readonly workspaceId: WorkspaceId;
  readonly start: ReturnType<typeof useStartOpen>;
  readonly isFirst: boolean;
};

export const HomeStart = ({ workspaceId, start, isFirst }: Props) => {
  const { isOpen, sectionRef, takeFocus, takeClick } = start;
  return (
    <section
      ref={sectionRef}
      aria-label="Start the next thing"
      data-home-start=""
      onFocusCapture={(event) => takeFocus({ event })}
      onClickCapture={(event) => takeClick({ event })}
      className="min-w-0"
    >
      <SessionKickoff
        key={workspaceId}
        workspaceId={workspaceId}
        fold={{
          isOpen,
          placeholder: isFirst ? START_KIND_COPY.goalSpoken : START_KIND_COPY.goalSlim,
          action: (
            <StartMicrophone
              onWrite={() => sectionRef.current?.querySelector('textarea')?.focus()}
            />
          ),
        }}
      />
    </section>
  );
};
