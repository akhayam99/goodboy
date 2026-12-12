import { useEffect, useState } from 'react';
import { APP_VERSION } from '../../../../../shared/lib/appVersion';
import { useAppStore } from '../../../../../store';
import { AppFrame } from '../audit/AppFrame';
import { seedFrame } from '../audit/frameSeed';
import { mockSceneIpc } from '../mockSceneIpc';

const CLICK_DELAY_MS = 250;

const PLATFORM = { os: 'macos', osVersion: '15.5', arch: 'aarch64', buildSha: '3f9c2ab' };

const BugReportBesideIconScene = () => {
  const [isReady, setIsReady] = useState(false);
  useEffect(() => {
    mockSceneIpc((command) => {
      if (command === 'plugin:app|version') {
        return APP_VERSION;
      }
      if (command === 'gh_status') {
        return { available: false, mode: 'absent', scopes: [] };
      }
      return command === 'app_platform' ? PLATFORM : null;
    });
    seedFrame({ context: 'board' });
    useAppStore.setState({ isHelpOpen: true });
    setIsReady(true);
  }, []);
  useEffect(() => {
    if (!isReady) {
      return;
    }
    const timer = window.setInterval(() => {
      const report = document.querySelector<HTMLElement>('[data-report-bug]');
      if (report === null) {
        return;
      }
      report.click();
      window.clearInterval(timer);
    }, CLICK_DELAY_MS);
    return () => window.clearInterval(timer);
  }, [isReady]);
  if (!isReady) {
    return null;
  }
  return <AppFrame view="board" />;
};

export const U25_R4_REPORT_SCENES = {
  'r4-report-bug': BugReportBesideIconScene,
};
