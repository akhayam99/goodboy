import { useEffect, useRef } from 'react';
import { TriangleAlert } from '@goodboy/ui/icons';
import { ICON_SIZE, InlineConfirm } from '@goodboy/ui';

type Props = {
  readonly targetName: string;
  readonly currentName: string;
  readonly running: number;
  readonly onOpenNewWindow: () => Promise<void>;
  readonly onStopAndOpenHere: () => void;
  readonly onCancel: () => void;
};

type LineParams = {
  readonly running: number;
  readonly currentName: string;
};

const activeLine = ({ running, currentName }: LineParams): string =>
  running === 1
    ? `Agents are at work in 1 session of ${currentName}.`
    : `Agents are at work in ${running} sessions of ${currentName}.`;

export const WorkspaceOpenConfirm = ({
  targetName,
  currentName,
  running,
  onOpenNewWindow,
  onStopAndOpenHere,
  onCancel,
}: Props) => {
  const boxRef = useRef<HTMLDivElement>(null);
  useEffect(() => {
    boxRef.current?.querySelector<HTMLElement>('[data-confirm-action]')?.focus();
  }, []);
  return (
    <div ref={boxRef} data-switcher-confirm="">
      <InlineConfirm
        role="alert"
        icon={<TriangleAlert size={ICON_SIZE.row} aria-hidden />}
        title={activeLine({ running, currentName })}
        description={`Switching to ${targetName} here stops them. A new window keeps them going.`}
        confirmLabel="Open in a new window"
        altAction={{ label: 'Stop them and switch', onClick: onStopAndOpenHere }}
        onConfirm={onOpenNewWindow}
        onCancel={onCancel}
      />
    </div>
  );
};
