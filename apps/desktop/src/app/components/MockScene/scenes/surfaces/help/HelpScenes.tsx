import { useEffect, useState } from 'react';
import { useAppStore } from '../../../../../../store';
import { AppFrame } from '../../audit/AppFrame';
import { seedFrame } from '../../audit/frameSeed';
import { SettingsFrame } from '../../audit/SettingsFrame';
import { seedBrandSettings } from '../../brand/settingsBrandSeed';

const SHORTCUTS_FOCUS = { scope: 'app', section: 'shortcuts' } as const;

const HelpPanelScene = () => {
  const [isReady, setIsReady] = useState(false);
  useEffect(() => {
    seedFrame({ context: 'board' });
    useAppStore.setState({ isHelpOpen: true });
    setIsReady(true);
  }, []);
  if (!isReady) {
    return null;
  }
  return <AppFrame view="board" />;
};

export const HELP_SCENES = {
  'help-panel-open': HelpPanelScene,
  'help-shortcuts-wide': () => <SettingsFrame focus={SHORTCUTS_FOCUS} seed={seedBrandSettings} />,
};
