// @vitest-environment happy-dom

vi.mock('@tauri-apps/api/core', async () =>
  (await import('../../../../store/storyHarness')).tauriCoreModuleMock(),
);
vi.mock('@tauri-apps/api/event', async () =>
  (await import('../../../../store/storyHarness')).tauriEventModuleMock(),
);
vi.mock('@tauri-apps/api/webview', () => ({
  getCurrentWebview: () => ({
    onDragDropEvent: async () => () => undefined,
  }),
}));

import { afterEach, describe, expect, it, vi } from 'vitest';
import { act, cleanup, renderHook } from '@testing-library/react';
import { brandId, type OpenQuestionId } from '@goodboy/types';
import type { PendingAttachment } from '../../../attachments/pendingAttachment';
import { answerDraftFiles } from '../../components/QuestionsTab/answerDraftFiles';
import { useAnswerFiles } from '.';

const QUESTION = brandId<OpenQuestionId>({ value: 'question-ledger-retry' });
const OTHER = brandId<OpenQuestionId>({ value: 'question-notify-relay' });

const CHART: PendingAttachment = {
  id: 'chart',
  fileName: 'ledger-core-chart.png',
  mimeType: 'image/png',
  blob: new Blob(['chart']),
  relPath: null,
};

afterEach(() => {
  cleanup();
  answerDraftFiles.clear({ questionId: QUESTION });
  answerDraftFiles.clear({ questionId: OTHER });
});

describe('the files of an answer draft', () => {
  it('keeps the files you attached when you leave the question and come back', () => {
    const first = renderHook(() => useAnswerFiles({ questionId: QUESTION }));
    act(() => first.result.current.setAttachments([CHART]));
    expect(answerDraftFiles.of({ questionId: QUESTION })).toEqual([CHART]);
    first.unmount();

    const back = renderHook(() => useAnswerFiles({ questionId: QUESTION }));

    expect(back.result.current.attachments).toEqual([CHART]);
    expect(answerDraftFiles.of({ questionId: QUESTION })).toEqual([CHART]);
  });

  it('never carries the files of one question to the next', () => {
    const view = renderHook(({ questionId }) => useAnswerFiles({ questionId }), {
      initialProps: { questionId: QUESTION },
    });
    act(() => view.result.current.setAttachments([CHART]));

    view.rerender({ questionId: OTHER });

    expect(view.result.current.attachments).toEqual([]);
    expect(answerDraftFiles.of({ questionId: OTHER })).toEqual([]);
    expect(answerDraftFiles.of({ questionId: QUESTION })).toEqual([CHART]);
  });
});
