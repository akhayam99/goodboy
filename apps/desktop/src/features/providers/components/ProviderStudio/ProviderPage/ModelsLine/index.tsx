import { MODEL_CATALOGS, visibleModelCount } from '@goodboy/core/providers';
import type { ProviderId } from '@goodboy/types';
import { Band, Button } from '@goodboy/ui';
import { useAppStore } from '../../../../../../store';
import { SettingRow } from '../../../../../settings/settingRow';
import { openWorkspacePage } from '../../../../../workspace/openWorkspacePage';
import { useHiddenModels } from '../../../../hooks/useHiddenModels';

type Props = {
  readonly providerId: ProviderId;
};

export const ModelsLine = ({ providerId }: Props) => {
  const hidden = useHiddenModels();
  const unlisted = useAppStore(
    (state) => state.listedModels.find((entry) => entry.providerId === providerId)?.ids.length ?? 0,
  );
  const total = MODEL_CATALOGS[providerId].length;
  if (total === 0) {
    return null;
  }
  const shown = visibleModelCount({ provider: providerId, hidden });
  const missing =
    unlisted === 0
      ? ''
      : unlisted === 1
        ? ' 1 more model of this account is too new for this list.'
        : ` ${unlisted} more models of this account are too new for this list.`;
  return (
    <Band label="Models" ariaLabel="Models" headingLevel={2} inset="content">
      <SettingRow
        label={`${shown} of ${total} models are on`}
        isPageWide
        help={`${shown === total ? 'In every workspace.' : 'The others stay out of every picker.'}${missing}`}
      >
        <Button
          size="sm"
          variant="secondary"
          onClick={() => openWorkspacePage({ section: 'models', row: 'models-by-weight' })}
        >
          Open Models
        </Button>
      </SettingRow>
    </Band>
  );
};
