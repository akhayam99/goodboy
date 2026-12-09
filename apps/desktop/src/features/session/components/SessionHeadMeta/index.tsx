import type { ReactNode } from 'react';
import { MetaRow, Tooltip } from '@goodboy/ui';
import { BranchChip } from '../../../../shared/components/BranchChip';
import { modelLabel } from '../../../chat/utils/chat-constants';

type Props = {
  readonly branch?: string | null;
  readonly model?: string | null;
  readonly origin?: ReactNode;
};

export const SessionHeadMeta = ({ branch, model, origin }: Props) => (
  <MetaRow
    items={[
      branch == null || branch === '' ? null : <BranchChip key="branch" branch={branch} />,
      model == null || model === '' ? null : (
        <Tooltip key="model" content={model}>
          <span data-head-model="" className="shrink-0">
            {modelLabel(model)}
          </span>
        </Tooltip>
      ),
      origin == null ? null : (
        <span key="origin" data-head-meta-origin="" className="flex min-w-0 items-center">
          {origin}
        </span>
      ),
    ]}
  />
);
