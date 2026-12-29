import { Avatar } from '@goodboy/ui';
import type { TeamFace } from '../view/teamFaceOf';

type Props = {
  readonly face: TeamFace;
  readonly size: 'md' | 'xl' | '2xl';
};

export const TeamAvatar = ({ face, size }: Props) => (
  <Avatar
    url={face.avatarUrl}
    alt=""
    size={size}
    initialsSource={face.name}
    initialsCount={2}
    shape={face.isRobot ? 'square' : 'round'}
  />
);
