import { ICON_SIZE } from '@goodboy/ui';
import { Hash, Lock, MessageSquare } from '@goodboy/ui/icons';
import type { TeamChannelKind } from '../rows/teamSnapshot';

type Props = {
  readonly kind: TeamChannelKind;
  readonly size?: number;
};

const ICONS = {
  public: Hash,
  private: Lock,
  direct: MessageSquare,
  group: MessageSquare,
} as const satisfies Record<TeamChannelKind, typeof Hash>;

export const TeamSpotIcon = ({ kind, size = ICON_SIZE.control }: Props) => {
  const Icon = ICONS[kind];
  return <Icon size={size} aria-hidden className="shrink-0 text-faint-foreground" />;
};
