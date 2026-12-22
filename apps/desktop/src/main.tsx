import './shared/lib/markScriptStart';
import { StrictMode, Suspense, lazy } from 'react';
import { createRoot } from 'react-dom/client';
import {
  CodeHighlighterContext,
  ErrorBoundary,
  RemoteImageLoaderProvider,
  type ErrorReportRequest,
} from '@goodboy/ui';
import { App } from './App';
import { isCallChipWindow } from './features/calendar/chip/isCallChipWindow';
import { installBackends } from './app/installBackends';
import { ScrollerStyleProvider } from './shared/components/ScrollerStyleProvider';
import { NAMES } from './shared/utils/names';
import { MOCK_ENABLED } from './shared/lib/mockMode';
import { schemaGate } from './shared/lib/schemaGate';
import { bootstrapContrast } from './shared/lib/contrast';
import { bootstrapMaterial } from './shared/lib/material';
import { bootstrapTheme } from './shared/lib/theme';
import { loadAvatarImage, loadRemoteImage } from './shared/lib/remoteImage';
import { requestOpenLink } from './shared/lib/requestOpenLink';
import { APP_CODE_HIGHLIGHTER } from './shared/lib/highlight/codeHighlighter';
import { logRenderCrash } from './features/bug-report/logRenderCrash';
import { CrashReport } from './features/bug-report/components/CrashReport';
import {
  crashKind,
  crashPart,
  describeCrash,
  installCrashCapture,
} from './features/bug-report/crashReport';
import './styles.css';

bootstrapTheme();
bootstrapContrast();
bootstrapMaterial();
installCrashCapture();

const MockEntry =
  import.meta.env.VITE_GOODBOY_MOCK === '1' && MOCK_ENABLED
    ? lazy(async () => {
        const [entry, runtime] = await Promise.all([
          import('./app/components/MockScene/MockEntry'),
          import('./app/components/MockScene/installMockRuntime'),
        ]);
        installBackends(runtime.mockRuntime());
        return { default: entry.MockEntry };
      })
    : null;

const CallChipWindow = lazy(async () => ({
  default: (await import('./features/calendar/chip/CallChipWindow')).CallChipWindow,
}));

if (MockEntry === null) {
  schemaGate.close();
}

const renderCrashReport = ({ error, componentStack }: ErrorReportRequest) => (
  <CrashReport
    heading={NAMES.reportThisCrash}
    initialLine={`Crash: ${crashKind({ error })}`}
    errorPart={crashPart({ message: error.message, stack: error.stack, componentStack })}
  />
);

const container = document.getElementById('root');
if (container === null) {
  throw new Error('root element not found');
}

const appRoot =
  MockEntry !== null ? (
    <Suspense fallback={null}>
      <MockEntry />
    </Suspense>
  ) : (
    <App />
  );

createRoot(container).render(
  <StrictMode>
    <ErrorBoundary
      describeError={describeCrash}
      renderReport={renderCrashReport}
      onCatch={logRenderCrash}
    >
      <RemoteImageLoaderProvider
        load={loadRemoteImage}
        loadAvatar={loadAvatarImage}
        onOpen={(url) => requestOpenLink({ url })}
      >
        <CodeHighlighterContext.Provider value={APP_CODE_HIGHLIGHTER}>
          <ScrollerStyleProvider>
            {isCallChipWindow() ? (
              <Suspense fallback={null}>
                <CallChipWindow />
              </Suspense>
            ) : (
              appRoot
            )}
          </ScrollerStyleProvider>
        </CodeHighlighterContext.Provider>
      </RemoteImageLoaderProvider>
    </ErrorBoundary>
  </StrictMode>,
);
