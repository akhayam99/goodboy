import { ICON_SIZE, SelectableRow } from '@goodboy/ui';
import { destinationOf } from '../../../../shared/navigation/destinationOf';

type Props = {
  readonly onOpenHome: () => void;
  readonly onOpenWorkflows: () => void;
  readonly onOpenImpact: () => void;
  readonly onClose: () => void;
};

type DoorParams = {
  readonly id: 'home' | 'workflows' | 'impact';
  readonly open: () => void;
};

export const WorkspaceDoorRows = ({
  onOpenHome,
  onOpenWorkflows,
  onOpenImpact,
  onClose,
}: Props) => {
  const doors: ReadonlyArray<DoorParams> = [
    { id: 'home', open: onOpenHome },
    { id: 'workflows', open: onOpenWorkflows },
    { id: 'impact', open: onOpenImpact },
  ];
  return (
    <>
      <div role="group" aria-label="Workspace" className="flex flex-col gap-0.5 p-1">
        {doors.map(({ id, open }) => {
          const destination = destinationOf({ id });
          const Icon = destination.icon;
          return (
            <SelectableRow
              key={id}
              selected={false}
              testId={`workspace-door-${id}`}
              className="h-8 items-center gap-tight px-2 text-ui"
              onClick={() => {
                onClose();
                open();
              }}
            >
              <Icon size={ICON_SIZE.row} aria-hidden />
              <span>{destination.label}</span>
            </SelectableRow>
          );
        })}
      </div>
    </>
  );
};
