// @vitest-environment happy-dom

import { afterEach, describe, expect, it, vi } from 'vitest';
import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { CallChip } from '.';
import { callNoticeOf } from '../../../meetings/copy/callNoticeOf';
import type { CallEnd } from '../callEndOf';
import type { TranscribePhase } from '../callChipTranscribeTypes';
import type { ChipView } from '../callChipTypes';
import { TRANSCRIBE_CHIP_COPY } from '../transcribeChipCopy';
import { TRANSCRIBING_TITLES } from '../transcribingTitles';

afterEach(cleanup);

const KEY = 'harborline-sync';
const NOW = 1_000_000;

const liveOf = (
  phase: TranscribePhase,
  line: string | null = null,
  callEnd: CallEnd | null = null,
  canReturn = true,
): Extract<ChipView, { kind: 'transcribing' }> => ({
  kind: 'transcribing',
  title: 'Harborline weekly sync',
  meetingKey: KEY,
  phase,
  elapsedMs: 724_000,
  runningSince: phase === 'live' || phase === 'waiting' ? NOW : null,
  callEnd,
  pauseCause: null,
  isMicPaused: false,
  micLine: null,
  keepGoingUntil: null,
  note: null,
  canReturn,
  line,
  pane: phase === 'mic-only' ? 'screenRecording' : null,
});

const renderChip = (view: ChipView, now = NOW) => {
  const onAct = vi.fn();
  render(<CallChip view={view} now={now} hasFailed={false} onAct={onAct} />);
  return onAct;
};

describe('the call chip while transcribing', () => {
  it('offers Transcribe this call only when the recorder can start', () => {
    const onAct = renderChip({
      kind: 'in-call',
      title: 'Harborline weekly sync',
      end: NOW + 60_000,
      joinedAt: NOW,
      heldCount: 0,
      canTranscribe: true,
      canReturn: true,
    });
    fireEvent.click(screen.getByRole('button', { name: 'Transcribe this call' }));
    expect(onAct).toHaveBeenCalledWith({ action: { kind: 'transcribe' } });
    cleanup();
    renderChip({
      kind: 'in-call',
      title: 'Harborline weekly sync',
      end: NOW + 60_000,
      joinedAt: NOW,
      heldCount: 0,
      canTranscribe: false,
      canReturn: true,
    });
    expect(screen.queryByRole('button', { name: 'Transcribe this call' })).toBeNull();
  });

  it('offers a heard call with Transcribe this call and Not now, and no modal', () => {
    const onAct = renderChip({
      kind: 'offered',
      app: 'Slack',
      startedAt: NOW,
      matchedTitle: null,
    });
    screen.getByText('Call in Slack');
    fireEvent.click(screen.getByRole('button', { name: 'Not now' }));
    expect(onAct).toHaveBeenLastCalledWith({ action: { kind: 'not-now' } });
    fireEvent.click(screen.getByRole('button', { name: 'Transcribe this call' }));
    expect(onAct).toHaveBeenLastCalledWith({ action: { kind: 'transcribe' } });
    expect(screen.queryByRole('dialog')).toBeNull();
    screen.getByRole('button', { name: 'Hide' });
  });

  it('shows no Return to call without a call link, in the quiet view and while transcribing', () => {
    renderChip({
      kind: 'in-call',
      title: 'Slack huddle, 14:05',
      end: null,
      joinedAt: NOW,
      heldCount: 0,
      canTranscribe: true,
      canReturn: false,
    });
    expect(screen.queryByRole('button', { name: 'Return to call' })).toBeNull();
    screen.getByRole('button', { name: 'Transcribe this call' });
    cleanup();
    renderChip(liveOf('live', null, null, false));
    expect(screen.queryByRole('button', { name: 'Return to call' })).toBeNull();
    cleanup();
    renderChip(liveOf('live'));
    screen.getByRole('button', { name: 'Return to call' });
  });

  it('shows the notice from the copy deck, copies it, and starts or cancels in one click', async () => {
    const writeText = vi.fn().mockResolvedValue(undefined);
    Object.defineProperty(navigator, 'clipboard', { value: { writeText }, configurable: true });
    const noticeText = callNoticeOf({ providerLabel: 'Claude' });
    const onAct = renderChip({
      kind: 'notice',
      title: 'Harborline weekly sync',
      meetingKey: KEY,
      noticeText,
    });
    screen.getByText('Tell the others first');
    screen.getByText(noticeText);
    fireEvent.click(screen.getByRole('button', { name: 'Copy notice' }));
    await waitFor(() => expect(writeText).toHaveBeenCalledWith(noticeText));
    await screen.findByRole('button', { name: 'Copied' });
    fireEvent.click(screen.getByRole('button', { name: 'Start transcribing' }));
    expect(onAct).toHaveBeenLastCalledWith({
      action: { kind: 'recorder', op: 'start', meetingKey: KEY },
    });
    fireEvent.click(screen.getByRole('button', { name: 'Cancel' }));
    expect(onAct).toHaveBeenLastCalledWith({
      action: { kind: 'recorder', op: 'stop', meetingKey: KEY },
    });
    expect(screen.queryByRole('button', { name: 'Hide' })).toBeNull();
  });

  it('tells the person when the notice could not be copied', async () => {
    Object.defineProperty(navigator, 'clipboard', {
      value: { writeText: vi.fn().mockRejectedValue(new Error('denied')) },
      configurable: true,
    });
    renderChip({
      kind: 'notice',
      title: 'Harborline weekly sync',
      meetingKey: KEY,
      noticeText: 'Heads up',
    });
    fireEvent.click(screen.getByRole('button', { name: 'Copy notice' }));
    await screen.findByRole('alert');
  });

  it('counts the recording clock from the time the state arrived and never offers Hide', () => {
    renderChip(liveOf('live'), NOW + 5_000);
    screen.getByText('12:09');
    screen.getByText('Transcribing');
    expect(screen.queryByRole('button', { name: 'Hide' })).toBeNull();
  });

  it('warns a minute before the call is stopped for being over, and not earlier', () => {
    const stopAt = NOW + 10 * 60_000;
    const callEnd: CallEnd = { reason: 'over', warnAt: stopAt - 60_000, stopAt };
    renderChip(liveOf('live', null, callEnd), stopAt - 90_000);
    expect(screen.queryByText(/The call is over/)).toBeNull();
    cleanup();
    renderChip(liveOf('live', null, callEnd), stopAt - 30_000);
    screen.getByText("The call is over. I'm stopping in 0:30.");
  });

  it('asks "The meeting ended. Stop transcript?" with Stop transcript and Keep going, then counts down', () => {
    const stopAt = NOW + 10 * 60_000;
    const callEnd: CallEnd = { reason: 'over', hintAt: NOW, warnAt: stopAt - 60_000, stopAt };
    const onAct = renderChip(liveOf('live', null, callEnd), NOW + 60_000);
    screen.getByText('The meeting ended. Stop transcript?');
    expect(screen.queryByText(/I'm stopping in/)).toBeNull();
    screen.getByRole('button', { name: TRANSCRIBE_CHIP_COPY.stopLabel });
    fireEvent.click(screen.getByRole('button', { name: 'Keep going' }));
    expect(onAct).toHaveBeenLastCalledWith({ action: { kind: 'keep-going', meetingKey: KEY } });
    cleanup();
    renderChip(liveOf('live', null, callEnd), stopAt - 30_000);
    expect(screen.queryByText('The meeting ended. Stop transcript?')).toBeNull();
    screen.getByText("The call is over. I'm stopping in 0:30.");
  });

  it('stays quiet before the meeting ends and after Keep going', () => {
    const stopAt = NOW + 10 * 60_000;
    const callEnd: CallEnd = { reason: 'over', hintAt: NOW, warnAt: stopAt - 60_000, stopAt };
    renderChip(liveOf('live', null, callEnd), NOW - 1);
    expect(screen.queryByText('The meeting ended. Stop transcript?')).toBeNull();
    expect(screen.queryByRole('button', { name: 'Keep going' })).toBeNull();
    cleanup();
    const kept: CallEnd = { reason: 'over', warnAt: stopAt + 60_000, stopAt: stopAt + 120_000 };
    renderChip(liveOf('live', null, kept), NOW + 60_000);
    expect(screen.queryByText('The meeting ended. Stop transcript?')).toBeNull();
  });

  it('asks the ended question on my own pause too, with Resume and Stop and no Keep going', () => {
    const stopAt = NOW + 10 * 60_000;
    const callEnd: CallEnd = { reason: 'over', hintAt: NOW, warnAt: stopAt - 60_000, stopAt };
    renderChip(liveOf('paused', null, callEnd), NOW + 60_000);
    screen.getByText('The meeting ended. Stop transcript?');
    expect(screen.queryByRole('button', { name: 'Keep going' })).toBeNull();
    screen.getByRole('button', { name: TRANSCRIBE_CHIP_COPY.resumeLabel });
    screen.getByRole('button', { name: TRANSCRIBE_CHIP_COPY.stopLabel });
  });

  it('asks nothing while the text is written after Stop, even with an end clock set', () => {
    const stopAt = NOW + 10 * 60_000;
    const callEnd: CallEnd = { reason: 'over', hintAt: NOW, warnAt: stopAt - 60_000, stopAt };
    renderChip(liveOf('writing', null, callEnd), NOW + 60_000);
    expect(screen.queryByText('The meeting ended. Stop transcript?')).toBeNull();
    renderChip(liveOf('writing', null, callEnd), stopAt - 30_000);
    expect(screen.queryByText(/I'm stopping in/)).toBeNull();
    expect(screen.queryByRole('button', { name: 'Keep going' })).toBeNull();
  });

  it('lets a decision close the window when the window says it may, and not otherwise', () => {
    const onClose = vi.fn();
    const onAct = vi.fn();
    render(
      <CallChip
        view={liveOf('live')}
        now={NOW}
        hasFailed={false}
        onAct={onAct}
        canClose
        onClose={onClose}
      />,
    );
    fireEvent.click(screen.getByRole('button', { name: 'Hide' }));
    expect(onClose).toHaveBeenCalledTimes(1);
    expect(onAct).not.toHaveBeenCalled();
    cleanup();
    render(
      <CallChip
        view={liveOf('live')}
        now={NOW}
        hasFailed={false}
        onAct={onAct}
        canClose={false}
        onClose={onClose}
      />,
    );
    expect(screen.queryByRole('button', { name: 'Hide' })).toBeNull();
  });

  it('makes the whole card a drag region and leaves every button a plain button', () => {
    renderChip(liveOf('live'));
    const regions = document.querySelectorAll('[data-tauri-drag-region]');
    expect(regions).toHaveLength(1);
    const region = regions[0];
    expect(region?.getAttribute('data-tauri-drag-region')).toBe('deep');
    expect(region?.getAttribute('data-call-chip')).toBe('transcribing');
    const stop = screen.getByRole('button', { name: TRANSCRIBE_CHIP_COPY.stopLabel });
    expect(region?.contains(stop)).toBe(true);
    for (const button of screen.getAllByRole('button')) {
      expect(button.tagName).toBe('BUTTON');
      expect(button.hasAttribute('data-tauri-drag-region')).toBe(false);
    }
  });

  it('counts down the two minutes before a silent call is stopped, with Stop still there', () => {
    const warnAt = NOW + 20 * 60_000;
    const callEnd: CallEnd = { reason: 'no-line', warnAt, stopAt: warnAt + 120_000 };
    renderChip(liveOf('live', null, callEnd), warnAt);
    screen.getByText("I haven't heard anything for 20 minutes. I'm stopping in 2:00.");
    screen.getByRole('button', { name: TRANSCRIBE_CHIP_COPY.stopLabel });
  });

  it('says the next call started with a half minute left', () => {
    const warnAt = NOW + 60_000;
    const callEnd: CallEnd = { reason: 'next-call', warnAt, stopAt: warnAt + 30_000 };
    renderChip(liveOf('live', null, callEnd), warnAt);
    screen.getByText("Your next call started. I'm stopping in 0:30.");
  });

  it('offers Keep going beside Stop while a cut is coming, and sends the action with the meeting', () => {
    const warnAt = NOW + 20 * 60_000;
    const callEnd: CallEnd = { reason: 'no-line', warnAt, stopAt: warnAt + 120_000 };
    const onAct = renderChip(liveOf('live', null, callEnd), warnAt);
    screen.getByRole('button', { name: TRANSCRIBE_CHIP_COPY.stopLabel });
    fireEvent.click(screen.getByRole('button', { name: 'Keep going' }));
    expect(onAct).toHaveBeenLastCalledWith({ action: { kind: 'keep-going', meetingKey: KEY } });
  });

  it('shows no Keep going while no cut is coming', () => {
    renderChip(liveOf('live'));
    expect(screen.queryByRole('button', { name: 'Keep going' })).toBeNull();
    cleanup();
    renderChip(liveOf('paused'));
    expect(screen.queryByRole('button', { name: 'Keep going' })).toBeNull();
    screen.getByRole('button', { name: TRANSCRIBE_CHIP_COPY.resumeLabel });
  });

  it('shows no Keep going on my own pause while a cut is coming, only Resume and Stop', () => {
    const warnAt = NOW + 20 * 60_000;
    const callEnd: CallEnd = { reason: 'no-line', warnAt, stopAt: warnAt + 120_000 };
    renderChip({ ...liveOf('paused', null, callEnd), pauseCause: 'me' }, warnAt);
    screen.getByText("I haven't heard anything for 20 minutes. I'm stopping in 2:00.");
    expect(screen.queryByRole('button', { name: 'Keep going' })).toBeNull();
    screen.getByRole('button', { name: TRANSCRIBE_CHIP_COPY.resumeLabel });
    screen.getByRole('button', { name: TRANSCRIBE_CHIP_COPY.stopLabel });
  });

  it('keeps Keep going on a mic only or call only recording while a cut is coming', () => {
    const warnAt = NOW + 20 * 60_000;
    const callEnd: CallEnd = { reason: 'no-line', warnAt, stopAt: warnAt + 120_000 };
    renderChip(liveOf('mic-only', null, callEnd), warnAt);
    screen.getByRole('button', { name: 'Keep going' });
    cleanup();
    renderChip(liveOf('call-only', null, callEnd), warnAt);
    screen.getByRole('button', { name: 'Keep going' });
  });

  it('says I paused when I left, with the time left, Keep going and Stop, and no Resume', () => {
    const stopAt = NOW + 120_000;
    const view = {
      ...liveOf('paused', 'Nothing is heard while paused.'),
      pauseCause: 'left' as const,
      callEnd: { reason: 'left' as const, warnAt: NOW, stopAt },
    };
    const onAct = renderChip(view, NOW + 30_000);
    screen.getByText("You left the call. I paused, and I'm stopping in 1:30.");
    expect(screen.queryByRole('button', { name: TRANSCRIBE_CHIP_COPY.resumeLabel })).toBeNull();
    screen.getByRole('button', { name: TRANSCRIBE_CHIP_COPY.stopLabel });
    fireEvent.click(screen.getByRole('button', { name: 'Keep going' }));
    expect(onAct).toHaveBeenLastCalledWith({ action: { kind: 'keep-going', meetingKey: KEY } });
  });

  it('says only that I paused for an app that holds no end, with Keep going and Stop', () => {
    renderChip({ ...liveOf('paused'), pauseCause: 'left' });
    screen.getByText('You left the call. I paused.');
    expect(screen.queryByText(/I'm stopping in/)).toBeNull();
    screen.getByRole('button', { name: 'Keep going' });
    screen.getByRole('button', { name: TRANSCRIBE_CHIP_COPY.stopLabel });
  });

  it('says I resumed after a rejoin and that I kept going after Keep going', () => {
    renderChip({ ...liveOf('live'), note: { kind: 'rejoined', until: NOW + 1_000 } });
    screen.getByText('You rejoined. I resumed.');
    cleanup();
    renderChip({ ...liveOf('live'), keepGoingUntil: NOW + 600_000 });
    screen.getByText("Kept going. I'll ignore the call for 10 minutes.");
    cleanup();
    renderChip({ ...liveOf('live'), note: { kind: 'rejoined', until: NOW - 1 } });
    expect(screen.queryByText('You rejoined. I resumed.')).toBeNull();
  });

  it('never shows a delete next to Keep going', () => {
    renderChip({ ...liveOf('paused'), pauseCause: 'left' });
    expect(screen.queryByRole('button', { name: /delete|discard|remove/i })).toBeNull();
  });

  it('says the transcript was stopped and saved when I left', () => {
    renderChip({
      kind: 'saved',
      title: 'Harborline weekly sync',
      meetingKey: KEY,
      minutes: 41,
      isLeft: true,
    });
    screen.getByText('You left the call. I stopped and saved the transcript.');
    screen.getByRole('button', { name: 'Open meeting' });
  });

  it('pauses, stops quietly and returns to the call from the live state', () => {
    const onAct = renderChip(liveOf('live'));
    fireEvent.click(screen.getByRole('button', { name: TRANSCRIBE_CHIP_COPY.pauseLabel }));
    expect(onAct).toHaveBeenLastCalledWith({
      action: { kind: 'recorder', op: 'pause', meetingKey: KEY },
    });
    const stop = screen.getByRole('button', { name: TRANSCRIBE_CHIP_COPY.stopLabel });
    expect(stop.getAttribute('data-variant')).toBe('quiet');
    fireEvent.click(stop);
    expect(onAct).toHaveBeenLastCalledWith({
      action: { kind: 'recorder', op: 'stop', meetingKey: KEY },
    });
    fireEvent.click(screen.getByRole('button', { name: 'Return to call' }));
    expect(onAct).toHaveBeenLastCalledWith({ action: { kind: 'return' } });
  });

  it('makes Pause transcript the one strong button while running, with Stop transcript last and quiet', () => {
    for (const phase of ['live', 'waiting'] as const) {
      renderChip(liveOf(phase));
      const pause = screen.getByRole('button', { name: TRANSCRIBE_CHIP_COPY.pauseLabel });
      expect(pause.getAttribute('data-variant')).toBe('primary');
      expect(document.querySelectorAll('[data-variant="primary"]')).toHaveLength(1);
      const ret = screen.getByRole('button', { name: 'Return to call' });
      expect(ret.getAttribute('data-variant')).toBe('secondary');
      const buttons = screen.getAllByRole('button');
      expect(buttons[0]).toBe(pause);
      expect(buttons[buttons.length - 1]).toBe(
        screen.getByRole('button', { name: TRANSCRIBE_CHIP_COPY.stopLabel }),
      );
      cleanup();
    }
  });

  it('makes Resume transcript the one strong button while paused, with Stop transcript last', () => {
    renderChip(liveOf('paused'));
    const resume = screen.getByRole('button', { name: TRANSCRIBE_CHIP_COPY.resumeLabel });
    expect(resume.getAttribute('data-variant')).toBe('primary');
    expect(document.querySelectorAll('[data-variant="primary"]')).toHaveLength(1);
    const buttons = screen.getAllByRole('button');
    expect(buttons[0]).toBe(resume);
    expect(buttons.at(-1)?.textContent).toBe(TRANSCRIBE_CHIP_COPY.stopLabel);
  });

  it('keeps Keep going beside a strong Pause transcript, and strong only when I left', () => {
    const callEnd: CallEnd = { reason: 'over', warnAt: NOW - 60_000, stopAt: NOW + 120_000 };
    renderChip(liveOf('live', null, callEnd));
    expect(screen.getByRole('button', { name: 'Keep going' }).getAttribute('data-variant')).toBe(
      'secondary',
    );
    expect(document.querySelectorAll('[data-variant="primary"]')).toHaveLength(1);
    cleanup();
    renderChip({ ...liveOf('paused'), pauseCause: 'left' });
    expect(screen.getByRole('button', { name: 'Keep going' }).getAttribute('data-variant')).toBe(
      'primary',
    );
    expect(document.querySelectorAll('[data-variant="primary"]')).toHaveLength(1);
  });

  it('resumes from a pause and stands the clock still', () => {
    const onAct = renderChip(liveOf('paused', 'Nothing is heard while paused.'), NOW + 90_000);
    screen.getByText('12:04');
    fireEvent.click(screen.getByRole('button', { name: TRANSCRIBE_CHIP_COPY.resumeLabel }));
    expect(onAct).toHaveBeenLastCalledWith({
      action: { kind: 'recorder', op: 'resume', meetingKey: KEY },
    });
  });

  it('offers Mute mic next to Pause while running, and Mute mic never stops the call', () => {
    const onAct = renderChip(liveOf('live'));
    fireEvent.click(screen.getByRole('button', { name: 'Mute mic' }));
    expect(onAct).toHaveBeenLastCalledWith({
      action: { kind: 'recorder', op: 'pause-me', meetingKey: KEY },
    });
    expect(screen.queryByRole('button', { name: 'Resume me' })).toBeNull();
    screen.getByRole('button', { name: TRANSCRIBE_CHIP_COPY.pauseLabel });
    cleanup();
    renderChip(liveOf('waiting'));
    screen.getByRole('button', { name: 'Mute mic' });
  });

  it('says I am not writing the mic and offers Resume me while my mic is paused', () => {
    const onAct = renderChip({
      ...liveOf('live'),
      isMicPaused: true,
      micLine: "I'm not writing your mic. I'm still transcribing the call.",
    });
    screen.getByText("I'm not writing your mic. I'm still transcribing the call.");
    expect(screen.queryByRole('button', { name: 'Mute mic' })).toBeNull();
    fireEvent.click(screen.getByRole('button', { name: 'Resume me' }));
    expect(onAct).toHaveBeenLastCalledWith({
      action: { kind: 'recorder', op: 'resume-me', meetingKey: KEY },
    });
    screen.getByRole('button', { name: TRANSCRIBE_CHIP_COPY.pauseLabel });
    screen.getByRole('button', { name: TRANSCRIBE_CHIP_COPY.stopLabel });
  });

  it('shows neither mic button while paused, writing, failed or on one channel', () => {
    for (const phase of ['paused', 'writing', 'failed', 'mic-only', 'call-only'] as const) {
      renderChip(liveOf(phase));
      expect(screen.queryByRole('button', { name: 'Mute mic' })).toBeNull();
      expect(screen.queryByRole('button', { name: 'Resume me' })).toBeNull();
      cleanup();
    }
  });

  it('keeps Resume me and hides Mute mic on one channel or a paused transcript while my mic is paused', () => {
    for (const phase of ['paused', 'mic-only', 'call-only'] as const) {
      const onAct = renderChip({ ...liveOf(phase), isMicPaused: true });
      expect(screen.queryByRole('button', { name: 'Mute mic' })).toBeNull();
      fireEvent.click(screen.getByRole('button', { name: 'Resume me' }));
      expect(onAct).toHaveBeenLastCalledWith({
        action: { kind: 'recorder', op: 'resume-me', meetingKey: KEY },
      });
      cleanup();
    }
  });

  it('hides Resume me while the transcript is writing or failed, whatever the mic says', () => {
    for (const phase of ['writing', 'failed'] as const) {
      renderChip({ ...liveOf(phase), isMicPaused: true });
      expect(screen.queryByRole('button', { name: 'Resume me' })).toBeNull();
      cleanup();
    }
  });

  it('says nothing is written when my mic is paused and only the mic is left', () => {
    renderChip({
      ...liveOf('mic-only', 'Goodboy hears your mic but not the call.'),
      isMicPaused: true,
      micLine: "I'm not writing anything. Your mic is paused and I can't hear the call.",
    });
    screen.getByText("I'm not writing anything. Your mic is paused and I can't hear the call.");
  });

  it('never shows a delete next to Pause, Resume or Stop, in any phase', () => {
    const phases: ReadonlyArray<TranscribePhase> = [
      'waiting',
      'live',
      'paused',
      'mic-only',
      'call-only',
      'writing',
      'failed',
    ];
    for (const phase of phases) {
      renderChip(liveOf(phase));
      expect(screen.queryByRole('button', { name: /delete|discard|remove/i })).toBeNull();
      cleanup();
    }
    renderChip({
      kind: 'saved',
      title: 'Harborline weekly sync',
      meetingKey: KEY,
      minutes: 41,
      isLeft: false,
    });
    expect(screen.queryByRole('button', { name: /delete|discard|remove/i })).toBeNull();
  });

  it('stops with Stop, which keeps the transcript and asks for no confirm', () => {
    const onAct = renderChip(liveOf('live'));
    fireEvent.click(screen.getByRole('button', { name: TRANSCRIBE_CHIP_COPY.stopLabel }));
    expect(onAct).toHaveBeenCalledTimes(1);
    expect(onAct).toHaveBeenLastCalledWith({
      action: { kind: 'recorder', op: 'stop', meetingKey: KEY },
    });
    expect(screen.queryByRole('alertdialog')).toBeNull();
  });

  it('opens System Settings from Mic only on the pane the recorder named', () => {
    const onAct = renderChip(liveOf('mic-only', 'Goodboy hears your mic but not the call.'));
    fireEvent.click(screen.getByRole('button', { name: 'Open System Settings' }));
    expect(onAct).toHaveBeenCalledWith({
      action: { kind: 'open-settings', pane: 'screenRecording' },
    });
  });

  it('keeps writing the transcript with no buttons and no Hide', () => {
    renderChip(liveOf('writing', 'Capture stopped.'));
    screen.getByText(TRANSCRIBING_TITLES.writing);
    expect(screen.queryAllByRole('button')).toHaveLength(0);
  });

  it('retries a failed start and lets the person close it', () => {
    const onAct = renderChip(liveOf('failed', 'The microphone went away.'));
    fireEvent.click(screen.getByRole('button', { name: TRANSCRIBE_CHIP_COPY.retryLabel }));
    expect(onAct).toHaveBeenLastCalledWith({
      action: { kind: 'recorder', op: 'start', meetingKey: KEY },
    });
    fireEvent.click(screen.getByRole('button', { name: 'Close' }));
    expect(onAct).toHaveBeenLastCalledWith({
      action: { kind: 'recorder', op: 'stop', meetingKey: KEY },
    });
  });

  it('shows the download with a bar, cancels it, and retries a failed one', () => {
    const onAct = renderChip({
      kind: 'model',
      title: 'Harborline weekly sync',
      text: 'Downloading the speech model, 38% of 574 MB',
      percent: 38,
      action: 'cancel',
      actionLabel: 'Cancel download',
    });
    expect(screen.getByRole('meter').getAttribute('aria-valuenow')).toBe('38');
    fireEvent.click(screen.getByRole('button', { name: 'Cancel download' }));
    expect(onAct).toHaveBeenLastCalledWith({ action: { kind: 'model-cancel' } });
    cleanup();
    const retry = renderChip({
      kind: 'model',
      title: 'Harborline weekly sync',
      text: "Couldn't download the speech model.",
      percent: null,
      action: 'retry',
      actionLabel: 'Retry download',
    });
    expect(screen.queryByRole('meter')).toBeNull();
    fireEvent.click(screen.getByRole('button', { name: 'Retry download' }));
    expect(retry).toHaveBeenLastCalledWith({ action: { kind: 'model-retry' } });
  });

  it('says the transcript is saved and opens the meeting', () => {
    const onAct = renderChip({
      kind: 'saved',
      title: 'Harborline weekly sync',
      meetingKey: KEY,
      minutes: 41,
      isLeft: false,
    });
    screen.getByText('Transcript saved');
    screen.getByText('Harborline weekly sync · 41 minutes');
    fireEvent.click(screen.getByRole('button', { name: 'Open meeting' }));
    expect(onAct).toHaveBeenLastCalledWith({ action: { kind: 'open-meeting', meetingKey: KEY } });
    fireEvent.click(screen.getByRole('button', { name: 'Close' }));
    expect(onAct).toHaveBeenLastCalledWith({ action: { kind: 'close-saved' } });
  });
});
