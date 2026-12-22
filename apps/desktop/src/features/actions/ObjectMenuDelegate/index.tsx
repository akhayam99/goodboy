import { useContext, type KeyboardEvent, type MouseEvent, type ReactNode } from 'react';
import { isMenuKey } from '../../../shared/keyboard/isMenuKey';
import { keepsNativeMenu } from '../../../shared/utils/keepsNativeMenu';
import { ObjectMenuContext } from '../components/ObjectMenuProvider/objectMenuContext';
import type { ObjectTarget } from '../types';

type KeyParams = {
  readonly key: string;
};

type Props = {
  readonly keyAttribute: string;
  readonly anchorPrefix: string;
  readonly targetOf: (params: KeyParams) => ObjectTarget | null;
  readonly children: ReactNode;
};

type RowParams = {
  readonly keyAttribute: string;
  readonly target: EventTarget;
};

type PointerParams = {
  readonly event: MouseEvent<HTMLElement>;
};

type PressParams = {
  readonly event: KeyboardEvent<HTMLElement>;
};

const KEYBOARD_INSET = 8;

const delegatedRowOf = ({ keyAttribute, target }: RowParams) => {
  if (!(target instanceof Element)) {
    return null;
  }
  const row = target.closest<HTMLElement>(`[${keyAttribute}]`);
  const key = row?.getAttribute(keyAttribute) ?? null;
  return row === null || key === null ? null : { row, key };
};

export const ObjectMenuDelegate = ({ keyAttribute, anchorPrefix, targetOf, children }: Props) => {
  const context = useContext(ObjectMenuContext);

  const onContextMenu = ({ event }: PointerParams): void => {
    const found = delegatedRowOf({ keyAttribute, target: event.target });
    if (context === null || found === null || event.defaultPrevented) {
      return;
    }
    if (keepsNativeMenu({ target: event.target, selection: null })) {
      return;
    }
    const target = targetOf({ key: found.key });
    if (target === null) {
      return;
    }
    event.preventDefault();
    context.open({
      target,
      point: { x: event.clientX, y: event.clientY },
      anchorKey: `${anchorPrefix}:${found.key}`,
      opener: found.row,
    });
  };

  const onKeyDown = ({ event }: PressParams): void => {
    const found = delegatedRowOf({ keyAttribute, target: event.target });
    if (context === null || found === null || event.defaultPrevented || !isMenuKey({ event })) {
      return;
    }
    const target = targetOf({ key: found.key });
    if (target === null) {
      return;
    }
    event.preventDefault();
    const rect = found.row.getBoundingClientRect();
    context.open({
      target,
      point: { x: rect.left + KEYBOARD_INSET, y: rect.bottom },
      anchorKey: `${anchorPrefix}:${found.key}`,
      opener: found.row,
    });
  };

  return (
    <div
      className="contents"
      onContextMenu={(event) => onContextMenu({ event })}
      onKeyDown={(event) => onKeyDown({ event })}
    >
      {children}
    </div>
  );
};
