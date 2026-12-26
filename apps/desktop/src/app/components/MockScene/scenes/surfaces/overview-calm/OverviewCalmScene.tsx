import { useEffect, useState } from 'react';
import { AppFrame } from '../../audit/AppFrame';
import { seedOverviewCalm, type OverviewCalmKind } from './overviewCalmSeed';

type Props = {
  readonly kind: OverviewCalmKind;
};

export const OverviewCalmScene = ({ kind }: Props) => {
  const [isReady, setIsReady] = useState(false);

  useEffect(() => {
    seedOverviewCalm({ kind });
    setIsReady(true);
  }, [kind]);

  if (!isReady) {
    return null;
  }
  return <AppFrame view="session" hasPane />;
};
