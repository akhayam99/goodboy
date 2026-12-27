import type { WorkspaceId } from '@goodboy/types';
import { SessionKickoff } from '../session/startSurfaces';
import type { useStartOpen } from './hooks/useStartOpen';
import { StartMicrophone } from './StartMicrophone';

type Props = {
  readonly workspaceId: WorkspaceId;
  readonly start: ReturnType<typeof useStartOpen>;
};

export const HomeStart = ({ workspaceId, start }: Props) => {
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
