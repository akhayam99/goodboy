import { useAppStore } from '../../../../store';
import { emptyBugReportDraft } from '../../../../store/slices/bugReportDraft/state';
import { APP_VERSION } from '../../../../shared/lib/appVersion';
import { isInstalledRelease } from '../../../changelog/isInstalledRelease';

export type HelpMark = {
  readonly hasUnseenRelease: boolean;
  readonly hasDraft: boolean;
  readonly reason: string | null;
};

export const useHelpMark = (): HelpMark => {
  const hasUnseenRelease = useAppStore((state) => {
    const seen = state.changelogSeenVersion;
    if (!state.changelogSeenHydrated || seen === null || seen.trim() === '') {
      return false;
    }
    if (APP_VERSION === null || APP_VERSION.trim() === '') {
      return false;
    }
    return !isInstalledRelease({ tag: seen, installed: APP_VERSION });
  });
  const hasDraft = useAppStore(
    (state) =>
      state.bugReportDraft.title !== '' ||
      state.bugReportDraft.description !== '' ||
      state.bugReportDraft.issueType !== emptyBugReportDraft.issueType,
  );
  if (hasUnseenRelease) {
    return { hasUnseenRelease, hasDraft, reason: 'new release notes' };
  }
  return { hasUnseenRelease, hasDraft, reason: hasDraft ? 'draft saved' : null };
};
