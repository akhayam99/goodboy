import type { NoticeTone } from '@goodboy/ui';
import { formatInteger } from '../../../../shared/utils/formatInteger';
import { nounFor } from '../../../../shared/utils/nounFor';
import type { CustomProbeList } from './probeCustomProvider';

type Params = {
  readonly list: CustomProbeList;
  readonly isKeyless: boolean;
};

type ProbeNotice = {
  readonly tone: NoticeTone;
  readonly title: string;
  readonly body: string;
};

export const probeNoticeOf = ({ list, isKeyless }: Params): ProbeNotice => {
  const { models, total, isKeyChecked } = list;
  const shown = formatInteger(models.length);
  const count =
    models.length < total
      ? `${shown} of ${formatInteger(total)} models shown.`
      : `${shown} ${nounFor({ count: models.length, one: 'model' })} found.`;
  if (!isKeyChecked && !isKeyless) {
    return {
      tone: 'warning',
      title: `Key not checked. ${count}`,
      body: 'A wrong key fails on the first reply.',
    };
  }
  return {
    tone: 'success',
    title: `Connected. ${count}`,
    body: 'Pick the ones agents may use.',
  };
};
