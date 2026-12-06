import { createElement } from 'react';
import { StatusDot } from './components/StatusDot';
import type { DockGridSpec } from './dockGridSpec';
import type { DockTabOption } from './dockTabsContext';

type Params = {
  readonly spec: DockGridSpec;
  readonly tabs: ReadonlyArray<string>;
  readonly shown?: string;
  readonly onClose?: DockGridSpec['onClose'];
};

export const dockTabOptionsOf = ({
  spec,
  tabs,
  shown,
  onClose,
}: Params): ReadonlyArray<DockTabOption> => {
  const cells = new Map(
    spec.columns
      .flat()
      .flatMap((cell) => [cell, ...(cell.tabs?.members ?? [])])
      .map((cell) => [cell.key, cell] as const),
  );
  return tabs.map((key): DockTabOption => {
    const cell = cells.get(key);
    const label = cell?.label ?? key;
    const badge =
      cell?.hasActivity === true && key !== shown
        ? createElement(StatusDot, { tone: 'warning', size: 'sm', ariaLabel: 'Has activity' })
        : undefined;
    const option = {
      value: key,
      label,
      ...(cell?.hint === undefined ? {} : { hint: cell.hint }),
      ...(cell?.ariaLabel === undefined ? {} : { ariaLabel: cell.ariaLabel }),
      ...(cell?.tooltip === undefined ? {} : { tooltip: cell.tooltip }),
      ...(badge === undefined ? {} : { badge }),
    };
    if (cell?.tabNode !== undefined) {
      return { ...option, node: cell.tabNode };
    }
    return {
      ...option,
      ...(cell?.icon === undefined ? {} : { icon: cell.icon }),
      ...(onClose === undefined ? {} : { onClose: () => onClose({ key }) }),
    };
  });
};
