import { InlineConfirm } from '@goodboy/ui';
import { Link } from '@goodboy/ui/icons';
import { linkHostOf } from '../linkHostOf';

type Props = {
  readonly link: string;
  readonly onConfirm: () => void;
  readonly onCancel: () => void;
};

export const UnknownLinkConfirm = ({ link, onConfirm, onCancel }: Props) => (
  <InlineConfirm
    role="primary"
    icon={<Link aria-hidden />}
    title={`Open ${linkHostOf({ link }) ?? link}?`}
    description="This link isn't from a known call app."
    confirmLabel="Open link"
    onConfirm={onConfirm}
    onCancel={onCancel}
  />
);
