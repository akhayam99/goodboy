// @vitest-environment node
import { describe, expect, it } from 'vitest';
import { actionIntentOf } from '../../../actions/actionIntentOf';
import { transcriptVerbOf } from './transcriptVerbOf';

describe('transcriptVerbOf', () => {
  it('names a verb and its object for each reason', () => {
    expect(transcriptVerbOf({ reason: 'failed' })).toBe('Open the transcript');
    expect(transcriptVerbOf({ reason: 'no-report' })).toBe('Write the report');
  });

  it('gives both verbs the neutral intent', () => {
    expect(actionIntentOf({ verb: transcriptVerbOf({ reason: 'failed' }) })).toBe('neutral');
    expect(actionIntentOf({ verb: transcriptVerbOf({ reason: 'no-report' }) })).toBe('neutral');
  });
});
