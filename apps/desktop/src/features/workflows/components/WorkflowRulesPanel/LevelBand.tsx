import type { WorkspaceId } from '@goodboy/types';
import { Band } from '@goodboy/ui';
import { LEVEL_SETTING_COPY } from '../../levelSettingCopy';
import { DefaultLevelSetting } from './DefaultLevelSetting';

type Props = {
  readonly workspaceId: WorkspaceId;
};

export const LevelBand = ({ workspaceId }: Props) => (
  <Band
    inset="content"
    label={LEVEL_SETTING_COPY.band}
    ariaLabel={LEVEL_SETTING_COPY.band}
    headingLevel={2}
  >
    <DefaultLevelSetting workspaceId={workspaceId} />
  </Band>
);
