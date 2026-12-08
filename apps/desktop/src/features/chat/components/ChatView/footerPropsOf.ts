import type { IsoDateTime, ProviderRunId } from '@goodboy/types';
import type { TranscriptItem } from '../../utils/transcript-items';
import type { TurnFooterInfo, TurnOutcome } from '../../utils/turnOutcome';

type Params = {
  readonly item: TranscriptItem;
  readonly footers: ReadonlyMap<ProviderRunId, TurnFooterInfo> | undefined;
  readonly hiddenKeys: ReadonlySet<string>;
};

type FooterProps = Readonly<{
  turnOutcome?: TurnOutcome | undefined;
  turnStartedAt?: IsoDateTime | null | undefined;
  isFooterHidden?: boolean;
}>;

export const footerPropsOf = ({ item, footers, hiddenKeys }: Params): FooterProps => {
  if (item.kind !== 'usage') {
    return {};
  }
  const footer = footers?.get(item.runId);
  return {
    turnOutcome: footer?.outcome,
    turnStartedAt: footer?.startedAt ?? null,
    isFooterHidden: hiddenKeys.has(item.key),
  };
};
