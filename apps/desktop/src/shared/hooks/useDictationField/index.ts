import { useEffect, useId, useRef } from 'react';
import { useAppStore } from '../../../store';
import { dictationFields } from '../../dictation/dictationFields';
import type { LastWordsField } from '../../dictation/lastWords';
import type { DictationTargetName } from '../../dictation/dictationTargets';

type Params = {
  readonly name: DictationTargetName | undefined;
  readonly value: string;
  readonly onChange: (value: string) => void;
  readonly lastWords?: Pick<LastWordsField, 'fieldId'> & Partial<Pick<LastWordsField, 'targetKey'>>;
};

export type DictationAttributes = {
  readonly 'data-dictation-target'?: string;
  readonly 'data-dictation-id'?: string;
  readonly 'data-dictating'?: '';
};

export const useDictationField = ({
  name,
  value,
  onChange,
  lastWords,
}: Params): DictationAttributes => {
  const own = useId();
  const fieldId = lastWords?.fieldId ?? own;
  const isDictating = useAppStore((state) => state.voiceDictation?.fieldId === fieldId);
  const valueRef = useRef(value);
  valueRef.current = value;
  const changeRef = useRef(onChange);
  changeRef.current = onChange;
  const placeRef = useRef('');
  placeRef.current = lastWords?.targetKey ?? '';

  useEffect(() => {
    if (name === undefined) {
      return;
    }
    dictationFields.set(fieldId, {
      name,
      getValue: () => valueRef.current,
      setValue: ({ value: next }) => changeRef.current(next),
      getPlace: () => {
        const { currentWorkspaceId, currentSessionId } = useAppStore.getState();
        return JSON.stringify([placeRef.current, currentWorkspaceId, currentSessionId]);
      },
    });
    return () => {
      dictationFields.delete(fieldId);
    };
  }, [fieldId, name]);

  if (name === undefined) {
    return {};
  }
  return {
    'data-dictation-target': name,
    'data-dictation-id': fieldId,
    ...(isDictating ? { 'data-dictating': '' as const } : {}),
  };
};
