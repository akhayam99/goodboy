import { CHECK_STATE } from '../../../../store/slices/notifications/errorRecovery';
import type { ReactNode } from 'react';
import { PaneShell } from '@goodboy/ui';
import { PageGuideButton } from '../../../../features/help/PageGuideButton';
import { appSectionPage } from '../../pages/appSectionPage';
import { APP_SECTIONS, type AppSection } from '../../pages/appSections';
import { BackupPage } from '../../../backup/components/BackupPage';
import { iphoneSettingsPage } from '../../../companion/iphoneSettingsPage';
import { useAppStore } from '../../../../store';
import { AppAboutYouSection } from './AppAboutYouSection';
import { AppResetSection } from './AppResetSection';
import { AppDevToolsSection } from './AppDevToolsSection';
import { AppGeneralSection } from './AppGeneralSection';
import { AwayAlertsBand } from './AwayAlertsBand';
import { AppVoiceSection } from './AppVoiceSection';
import { SearchIndexBand } from './SearchIndexBand';
import { ShortcutsSection } from './ShortcutsSection';
import { STORAGE_APP_PAGES } from '../../../storage/storageAppPages';
import { useStorageMeta } from '../../../storage/useStorageMeta';
import { UpdatesSection } from './UpdatesSection';
import { SETTINGS_PANE_ENTRY } from './settingsPaneEntry';

type Props = {
  readonly section: AppSection;
  readonly isUpdatesFocused?: boolean;
};

type PaneSection = Exclude<AppSection, 'iphone'>;

type BodyProps = {
  readonly section: PaneSection;
  readonly isUpdatesFocused: boolean;
};

const SECTION_ACTIONS: Readonly<Partial<Record<PaneSection, ReactNode>>> = {
  storage: STORAGE_APP_PAGES.storage.actions,
};

const SectionBody = ({ section, isUpdatesFocused }: BodyProps) => {
  switch (section) {
    case 'about-you':
      return <AppAboutYouSection />;
    case 'alerts':
      return <AwayAlertsBand />;
    case 'general':
      return <AppGeneralSection />;
    case 'shortcuts':
      return <ShortcutsSection />;
    case 'devtools':
      return <AppDevToolsSection />;
    case 'storage':
      return (
        <div className="flex flex-col gap-section">
          {STORAGE_APP_PAGES.storage.body}
          <SearchIndexBand />
        </div>
      );
    case 'voice':
      return <AppVoiceSection />;
    case 'backup':
      return (
        <div className="flex flex-col gap-section">
          <UpdatesSection isFocused={isUpdatesFocused} />
          <BackupPage />
          <AppResetSection />
        </div>
      );
    default: {
      const exhaustive: never = section;
      return exhaustive;
    }
  }
};

export const AppScopePanel = ({ section, isUpdatesFocused = false }: Props) => {
  const reportError = useAppStore((state) => state.reportError);
  const storageMeta = useStorageMeta();
  if (section === 'iphone') {
    return iphoneSettingsPage({
      animationClassName: SETTINGS_PANE_ENTRY,
      onStopFailed: (failure) => void reportError({ ...failure, recovery: CHECK_STATE }),
    });
  }
  const meta: Readonly<Partial<Record<PaneSection, string>>> = {
    storage: storageMeta,
  };
  const label = APP_SECTIONS.find((entry) => entry.id === section)?.label ?? section;
  return (
    <PaneShell
      page={appSectionPage({ section })}
      key={section}
      animationClassName={SETTINGS_PANE_ENTRY}
      title={label}
      meta={meta[section]}
      actions={SECTION_ACTIONS[section]}
      guide={<PageGuideButton />}
    >
      <SectionBody section={section} isUpdatesFocused={isUpdatesFocused} />
    </PaneShell>
  );
};
