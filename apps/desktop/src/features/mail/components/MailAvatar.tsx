import { Avatar } from '@goodboy/ui';
import { useSenderLogo } from '../hooks/useSenderLogo';
import type { MailFace } from '../view/mailEntryTypes';
import type { MailAvatarSize } from './mailAvatarSize';
import { MailGlyphTile } from './MailGlyphTile';

type Props = {
  readonly face: MailFace;
  readonly size: MailAvatarSize;
};

export const MailAvatar = ({ face, size }: Props) => {
  const logo = useSenderLogo({ message: face.glyph === 'company' ? face.message : null });
  if (face.glyph !== 'person' && face.glyph !== 'company') {
    return <MailGlyphTile glyph={face.glyph} size={size} />;
  }
  return (
    <Avatar
      url={null}
      alt=""
      size={size}
      initialsSource={face.name}
      initialsCount={2}
      shape={face.glyph === 'company' ? 'square' : 'round'}
      picture={logo}
    />
  );
};
