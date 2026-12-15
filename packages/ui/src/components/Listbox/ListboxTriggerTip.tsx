import type { ComponentProps } from 'react';
import { Tooltip } from '../Tooltip';

type Props = {
  readonly reason: string | undefined;
  readonly children: ComponentProps<typeof Tooltip>['children'];
};

export const ListboxTriggerTip = ({ reason, children }: Props) =>
  reason === undefined ? children : <Tooltip content={reason}>{children}</Tooltip>;
