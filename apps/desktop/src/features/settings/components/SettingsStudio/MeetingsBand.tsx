import { useEffect, useState } from 'react';
import { Band, Button, ICON_SIZE, InlineConfirm, SegmentedTabs } from '@goodboy/ui';
import { Trash2 } from '@goodboy/ui/icons';
import { useAppStore } from '../../../../store';
import { READ_FAILED } from '../../../../store/slices/notifications/errorRecovery';
import { countNoun } from '../../../../shared/utils/countNoun';
import { deleteForGoodConfirmOf } from '../../../meetings/copy/deleteForGoodConfirmOf';
import { retentionChangeLineOf } from '../../../meetings/copy/retentionChangeLineOf';
import {
  RETENTION_DAY_CHOICES,
  retentionDaysOf,
  SETTING_MEETINGS_RETENTION_DAYS,
} from '../../../meetings/retentionDaysOf';
import { transcriptsLostOf } from '../../../meetings/retentionOf';
import { SettingRow } from './SettingRow';
import { MeetingsModelSlot } from './MeetingsModelSlot';

type NextParams = {
  readonly next: number;
};

const RETENTION_HELP = 'Transcripts are deleted this long after the call. Notes you typed stay.';
const DELETE_ALL_TITLE = 'Delete every transcript for good?';

export const MeetingsBand = () => {
  const raw = useAppStore((state) => state.settings[SETTING_MEETINGS_RETENTION_DAYS]);
  const list = useAppStore((state) => state.meetingsList);
  const facts = useAppStore((state) => state.meetingsFacts);
  const loadSetting = useAppStore((state) => state.loadSetting);
  const saveSetting = useAppStore((state) => state.saveSetting);
  const reportError = useAppStore((state) => state.reportError);
  const runMeetingsSweep = useAppStore((state) => state.runMeetingsSweep);
  const deleteAllMeetingTranscripts = useAppStore((state) => state.deleteAllMeetingTranscripts);
  const [pendingDays, setPendingDays] = useState<number | null>(null);
  const [isConfirmingAll, setIsConfirmingAll] = useState(false);
  const days = retentionDaysOf({ value: raw });
  const meetings = (list ?? []).map((state) => state.meeting);
  const totalMinutes = (list ?? []).reduce((sum, state) => sum + (state.transcriptMinutes ?? 0), 0);
  const transcriptCount = facts.filter((fact) => fact.segmentCount > 0).length;
  const lostCount =
    pendingDays === null
      ? 0
      : transcriptsLostOf({ meetings, facts, retentionDays: pendingDays, now: Date.now() });
  const confirmAll = deleteForGoodConfirmOf({ minutes: totalMinutes });

  const loadMeetings = useAppStore((state) => state.loadMeetings);

  useEffect(() => {
    void loadMeetings({ now: Date.now() });
  }, [loadMeetings]);

  useEffect(() => {
    if (raw !== undefined) {
      return;
    }
    void loadSetting(SETTING_MEETINGS_RETENTION_DAYS).catch((error: unknown) =>
      reportError({
        recovery: READ_FAILED,
        title: "Couldn't read how long transcripts are kept",
        error,
      }),
    );
  }, [raw, loadSetting, reportError]);

  const apply = async ({ next }: NextParams): Promise<void> => {
    try {
      await saveSetting(SETTING_MEETINGS_RETENTION_DAYS, String(next));
    } catch (error) {
      await reportError({
        recovery: READ_FAILED,
        title: "Couldn't save how long transcripts are kept",
        error,
      });
      return;
    }
    setPendingDays(null);
    await runMeetingsSweep({ now: Date.now() });
  };

  const choose = ({ next }: NextParams): void => {
    if (next === days) {
      setPendingDays(null);
      return;
    }
    const lost = transcriptsLostOf({
      meetings,
      facts,
      retentionDays: next,
      now: Date.now(),
    });
    if (lost > 0) {
      setPendingDays(next);
      return;
    }
    void apply({ next });
  };

  return (
    <Band inset="content" label="Meetings" headingLevel={2}>
      <div className="flex flex-col gap-3">
        <SettingRow label="Keep transcripts" help={RETENTION_HELP}>
          <SegmentedTabs
            size="sm"
            ariaLabel="Keep transcripts for"
            value={String(pendingDays ?? days)}
            options={RETENTION_DAY_CHOICES.map((choice) => ({
              value: String(choice),
              label: `${choice} days`,
            }))}
            onChange={(value) => choose({ next: retentionDaysOf({ value }) })}
          />
        </SettingRow>
        {pendingDays === null ? null : (
          <InlineConfirm
            role="caution"
            icon={<Trash2 size={ICON_SIZE.notice} aria-hidden />}
            title={`Keep transcripts for ${countNoun({ count: pendingDays, one: 'day' })}?`}
            description={retentionChangeLineOf({ days: pendingDays, transcriptCount: lostCount })}
            confirmLabel="Delete transcripts"
            onConfirm={() => apply({ next: pendingDays })}
            onCancel={() => setPendingDays(null)}
          />
        )}
        <MeetingsModelSlot />
        {transcriptCount > 0 && !isConfirmingAll ? (
          <Button
            size="sm"
            variant="ghost-danger"
            intent="destructive"
            className="self-start"
            onClick={() => setIsConfirmingAll(true)}
          >
            Delete all transcripts
          </Button>
        ) : null}
        {isConfirmingAll ? (
          <InlineConfirm
            role="danger"
            icon={<Trash2 size={ICON_SIZE.notice} aria-hidden />}
            title={DELETE_ALL_TITLE}
            description={confirmAll.line}
            confirmLabel={confirmAll.confirmLabel}
            cancelLabel={confirmAll.cancelLabel}
            onConfirm={async () => {
              await deleteAllMeetingTranscripts({ now: Date.now() });
              setIsConfirmingAll(false);
            }}
            onCancel={() => setIsConfirmingAll(false)}
          />
        ) : null}
      </div>
    </Band>
  );
};
