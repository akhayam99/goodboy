import type { ProviderId } from '@goodboy/types';
import { ICON_SIZE } from '@goodboy/ui';
import { ProviderGlyph } from '../../../../../shared/components/RoutingPicker/ProviderGlyph';

type Props = {
  readonly provider: ProviderId | null;
};

export const RunGraphProviderMark = ({ provider }: Props) =>
  provider === null ? null : <ProviderGlyph id={provider} size={ICON_SIZE.row} />;
