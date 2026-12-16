import { describe, expect, it } from 'vitest';
import { modelStatusOf } from '../../shared/speechModel/testing/modelStatusOf';
import { modelSettingsRowOf } from './modelSettingsRowOf';

describe('modelSettingsRowOf', () => {
  it('says it is checking before the first answer', () => {
    const row = modelSettingsRowOf({ status: null, hasFailed: false });
    expect(row.title).toBe('Speech model');
    expect(row.lines).toEqual(['Checking the speech model.']);
    expect(row.action).toBeNull();
  });

  it('says transcription is not available when the first answer failed', () => {
    const row = modelSettingsRowOf({ status: null, hasFailed: true });
    expect(row.lines).toEqual(["Transcription isn't available here."]);
    expect(row.action).toBeNull();
  });

  it('says the model is ready with its name and size on disk, and has no action', () => {
    const row = modelSettingsRowOf({
      status: modelStatusOf({ state: 'ready' }),
      hasFailed: false,
    });
    expect(row.title).toBe('Speech model ready');
    expect(row.lines).toEqual(['large-v3-turbo, 547 MB on disk']);
    expect(row.tone).toBe('quiet');
    expect(row.action).toBeNull();
    expect(row.actionLabel).toBeNull();
  });

  it('keeps checking while the model verifies', () => {
    const row = modelSettingsRowOf({
      status: modelStatusOf({ state: 'verifying' }),
      hasFailed: false,
    });
    expect(row.lines).toEqual(['Checking the speech model.']);
    expect(row.action).toBeNull();
  });

  it('shows the progress, the privacy line and Cancel while downloading', () => {
    const row = modelSettingsRowOf({
      status: modelStatusOf({ state: 'downloading', doneBytes: 287_000_000 }),
      hasFailed: false,
    });
    expect(row.lines[0]).toBe('Downloading the speech model, 50% of 547 MB');
    expect(row.lines).toHaveLength(2);
    expect(row.lines[1]).toMatch(/The request carries nothing from your calls or notes/);
    expect(row.action).toBe('cancel');
    expect(row.actionLabel).toBe('Cancel download');
  });

  it('offers Start download after a cancelled download', () => {
    const row = modelSettingsRowOf({
      status: modelStatusOf({ state: 'idle', message: 'cancelled' }),
      hasFailed: false,
    });
    expect(row.lines).toEqual(['The speech model download was cancelled.']);
    expect(row.action).toBe('retry');
    expect(row.actionLabel).toBe('Start download');
  });

  it('offers the download on an untouched idle model', () => {
    const row = modelSettingsRowOf({
      status: modelStatusOf({ state: 'idle' }),
      hasFailed: false,
    });
    expect(row.lines).toEqual(['I transcribe on this Mac after a one time download of 547 MB.']);
    expect(row.action).toBe('retry');
    expect(row.actionLabel).toBe('Download speech model');
  });

  it('shows the failure kind and Retry download', () => {
    const row = modelSettingsRowOf({
      status: modelStatusOf({ state: 'failed', failure: 'network', message: 'offline' }),
      hasFailed: false,
    });
    expect(row.lines[0]).toMatch(/Check your connection/);
    expect(row.tone).toBe('problem');
    expect(row.action).toBe('retry');
    expect(row.actionLabel).toBe('Retry download');
  });

  it('falls back to the message when it failed with no failure kind', () => {
    const row = modelSettingsRowOf({
      status: modelStatusOf({ state: 'failed', failure: null, message: 'offline' }),
      hasFailed: false,
    });
    expect(row.lines).toEqual(['offline']);
    expect(row.tone).toBe('problem');
    expect(row.action).toBe('retry');
  });

  it('falls back to the default line when it failed with no failure kind and no message', () => {
    const row = modelSettingsRowOf({
      status: modelStatusOf({ state: 'failed', failure: null, message: null }),
      hasFailed: false,
    });
    expect(row.lines).toEqual(["The speech model isn't ready."]);
  });

  it.each(['not-offered', 'unpublished'] as const)(
    'shows the message when the model is %s',
    (state) => {
      const row = modelSettingsRowOf({
        status: modelStatusOf({ state, message: 'Not offered on this Mac.' }),
        hasFailed: false,
      });
      expect(row.lines).toEqual(['Not offered on this Mac.']);
      expect(row.tone).toBe('quiet');
      expect(row.action).toBeNull();
    },
  );

  it.each(['not-offered', 'unpublished'] as const)(
    'says transcription is not available when the model is %s with no message',
    (state) => {
      const row = modelSettingsRowOf({
        status: modelStatusOf({ state, message: null }),
        hasFailed: false,
      });
      expect(row.lines).toEqual(["Transcription isn't available here."]);
    },
  );
});
