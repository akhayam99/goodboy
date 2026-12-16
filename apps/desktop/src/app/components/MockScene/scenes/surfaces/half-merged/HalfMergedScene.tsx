import { useEffect, useState } from 'react';
import { applyDocumentTheme } from '../../../../../../shared/lib/theme';
import { AppFrame } from '../../audit/AppFrame';
import { seedFrameChromeStubs } from '../../audit/frameSeed';
import { seedHalfMerged } from './halfMergedSeed';

type Props = {
  readonly theme: 'dark' | 'light';
};

export const HalfMergedScene = ({ theme }: Props) => {
  const [isReady, setIsReady] = useState(false);
  useEffect(() => {
    applyDocumentTheme({ theme });
    seedHalfMerged();
    seedFrameChromeStubs();
    setIsReady(true);
  }, [theme]);
  if (!isReady) {
    return null;
  }
  return <AppFrame view="board" />;
};
