import type { ProviderId } from '@goodboy/types';
import { Notice } from '@goodboy/ui';
import { PROVIDER_LABEL } from '../../../providers/providerLabel';
import { splitRuleProviders } from '../../utils/providerSupport';

type Props = {
  readonly activeProviders: ReadonlyArray<ProviderId>;
};

export const IgnoredDenyNotice = ({ activeProviders }: Props) => {
  const { ignorers } = splitRuleProviders({ providers: activeProviders });
  const names = ignorers.map((provider) => PROVIDER_LABEL[provider]);
  const joined =
    names.length < 2
      ? names.join('')
      : `${names.slice(0, -1).join(', ')} and ${names[names.length - 1]}`;
  return (
    <Notice
      tone="warning"
      placement="inline"
      title="A Never rule only stops Claude"
      body={`${joined} also ${names.length === 1 ? 'runs' : 'run'} agents. Pick Claude, or set the default to Read only.`}
    />
  );
};
