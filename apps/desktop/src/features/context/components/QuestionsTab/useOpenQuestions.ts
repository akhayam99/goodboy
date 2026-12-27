import { create } from 'zustand';
import type {
  EffortLevel,
  OpenQuestionId,
  OpenQuestionSelectMode,
  ProviderId,
} from '@goodboy/types';
import { storedQuestionDrafts } from '../../storedQuestionDrafts';

export type DelegateRouting = {
  readonly provider: ProviderId | '';
  readonly model: string;
  readonly effort: EffortLevel;
};

export type AnswerIntent =
  | { readonly kind: 'person' }
  | { readonly kind: 'agent'; readonly hints: string; readonly routing: DelegateRouting };

export const PERSON_ANSWERS: AnswerIntent = { kind: 'person' };

export type QuestionDraft = {
  selectedSuggestions: ReadonlyArray<string>;
  hasUndoneTicks?: boolean;
  customAnswer: string;
  showCustomField: boolean;
  answerIntent: AnswerIntent;
};

const isDelegatedDraft = (draft: QuestionDraft | undefined): boolean =>
  draft?.answerIntent.kind === 'agent';

type TakeBackParams = {
  readonly questionId: OpenQuestionId;
  readonly ticks: ReadonlyArray<string>;
};

type OpenQuestionsUiState = {
  drafts: Record<string, QuestionDraft>;
  toggleSuggestion: (
    questionId: OpenQuestionId,
    suggestion: string,
    mode?: OpenQuestionSelectMode,
  ) => void;
  setCustomAnswer: (questionId: OpenQuestionId, text: string) => void;
  toggleCustomField: (questionId: OpenQuestionId, mode?: OpenQuestionSelectMode) => void;
  takeBack: (params: TakeBackParams) => void;
  setAnswerIntent: (questionId: OpenQuestionId, intent: AnswerIntent) => void;
  clearDraft: (questionId: OpenQuestionId) => void;
  flashAnswered: (ids: ReadonlyArray<OpenQuestionId>) => void;
};

function emptyDraft(): QuestionDraft {
  return {
    selectedSuggestions: [],
    customAnswer: '',
    showCustomField: false,
    answerIntent: PERSON_ANSWERS,
  };
}

export const deriveDraftAnswer = (draft: QuestionDraft | undefined): string => {
  if (draft === undefined || isDelegatedDraft(draft)) {
    return '';
  }
  const custom = draft.showCustomField ? draft.customAnswer.trim() : '';
  const parts =
    custom.length > 0 ? [...draft.selectedSuggestions, custom] : draft.selectedSuggestions;
  return parts.join(', ');
};

type MessageTextParams = {
  readonly draft: QuestionDraft | undefined;
};

export const messageTextOf = ({ draft }: MessageTextParams): string =>
  deriveDraftAnswer(draft?.hasUndoneTicks === true ? { ...draft, selectedSuggestions: [] } : draft);

export const isDraftReady = (draft: QuestionDraft | undefined): boolean =>
  isDelegatedDraft(draft) || deriveDraftAnswer(draft).length > 0;

type StoredParams = {
  readonly drafts: Record<string, QuestionDraft>;
  readonly questionId: OpenQuestionId;
};

const withStored = ({ drafts, questionId }: StoredParams): Pick<StoredParams, 'drafts'> => {
  const draft = drafts[questionId];
  if (draft !== undefined) {
    storedQuestionDrafts.save({ questionId, draft });
  }
  return { drafts };
};

export const useOpenQuestions = create<OpenQuestionsUiState>((set, get) => ({
  drafts: { ...storedQuestionDrafts.read() },

  toggleSuggestion: (questionId, suggestion, mode = 'one') => {
    const drafts = { ...get().drafts };
    const draft = drafts[questionId] ?? emptyDraft();
    const alreadySelected = draft.selectedSuggestions.includes(suggestion);
    if (mode === 'one') {
      drafts[questionId] = { ...draft, selectedSuggestions: [suggestion], showCustomField: false };
      set(withStored({ drafts, questionId }));
      return;
    }
    const next = alreadySelected
      ? draft.selectedSuggestions.filter((s) => s !== suggestion)
      : [...draft.selectedSuggestions, suggestion];
    drafts[questionId] = { ...draft, selectedSuggestions: next, hasUndoneTicks: false };
    set(withStored({ drafts, questionId }));
  },

  setCustomAnswer: (questionId, text) => {
    const drafts = { ...get().drafts };
    const draft = drafts[questionId] ?? emptyDraft();
    drafts[questionId] = { ...draft, customAnswer: text, showCustomField: true };
    set(withStored({ drafts, questionId }));
  },

  toggleCustomField: (questionId, mode = 'many') => {
    const drafts = { ...get().drafts };
    const draft = drafts[questionId] ?? emptyDraft();
    if (mode === 'one') {
      drafts[questionId] = { ...draft, selectedSuggestions: [], showCustomField: true };
      set(withStored({ drafts, questionId }));
      return;
    }
    drafts[questionId] = { ...draft, showCustomField: !draft.showCustomField };
    set(withStored({ drafts, questionId }));
  },

  takeBack: ({ questionId, ticks }) => {
    const drafts = { ...get().drafts };
    const known = drafts[questionId];
    if (known === undefined && ticks.length === 0) {
      return;
    }
    const draft = known ?? emptyDraft();
    drafts[questionId] = {
      ...draft,
      selectedSuggestions: ticks,
      hasUndoneTicks: ticks.length > 0,
      showCustomField: draft.customAnswer !== '',
    };
    set(withStored({ drafts, questionId }));
  },

  setAnswerIntent: (questionId, intent) => {
    const drafts = { ...get().drafts };
    const draft = drafts[questionId] ?? emptyDraft();
    drafts[questionId] = { ...draft, answerIntent: intent };
    set(withStored({ drafts, questionId }));
  },

  clearDraft: (questionId) => {
    const drafts = { ...get().drafts };
    delete drafts[questionId];
    storedQuestionDrafts.drop({ questionIds: [questionId] });
    set({ drafts });
  },

  flashAnswered: (ids) => {
    const drafts = { ...get().drafts };
    for (const id of ids) delete drafts[id];
    storedQuestionDrafts.drop({ questionIds: ids });
    set({ drafts });
  },
}));
