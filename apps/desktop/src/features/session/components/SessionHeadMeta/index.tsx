import type { ReactNode } from 'react';
import type { ProviderId } from '@goodboy/types';
import { TruncatedText } from '@goodboy/ui';
import { PROVIDER_LABEL } from '../../../providers/providerLabel';
import { modelLabel } from '../../../chat/utils/chat-constants';
import { HeadDivider } from './HeadDivider';

type Props = {
  readonly state: ReactNode;
  readonly model: string | null;
  readonly provider: ProviderId | null;
  readonly isProviderNamed: boolean;
  readonly memory?: ReactNode;
  readonly place: string | null;
  readonly steps?: ReactNode;
};

export const SessionHeadMeta = ({
  state,
  model,
  provider,
  isProviderNamed,
  memory = null,
  place,
  steps = null,
}: Props) => (
  <span className="flex min-w-0 items-center gap-1 whitespace-nowrap">
    {state}
    {model === null || model === '' ? null : (
      <>
        <HeadDivider />
        <span data-head-model="" className="shrink-0">
          {modelLabel(model, provider)}
          {!isProviderNamed || provider === null ? null : (
            <span data-head-provider="" data-head-drops="third" className="@max-lg:hidden">
              {` on ${PROVIDER_LABEL[provider]}`}
            </span>
          )}
        </span>
      </>
    )}
    {memory}
    {steps}
    {place === null || place === '' ? null : (
      <span
        data-head-place=""
        data-head-drops="first"
        className="flex min-w-0 items-center gap-1 @max-4xl:hidden"
      >
        <HeadDivider />
        <TruncatedText className="min-w-0">{place}</TruncatedText>
      </span>
    )}
  </span>
);
