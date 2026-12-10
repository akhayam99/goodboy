import { useRef, useState, type RefObject } from 'react';

export type PromptTab = 'write' | 'preview';

type Params = {
  readonly hasPreview: boolean;
  readonly value: string;
};

type SwitchParams = {
  readonly next: PromptTab;
};

type PromptTabs = {
  readonly tab: PromptTab;
  readonly previewText: string;
  readonly previewHeight: number;
  readonly bodyRef: RefObject<HTMLDivElement | null>;
  readonly switchTab: (params: SwitchParams) => void;
};

export const usePromptTabs = ({ hasPreview, value }: Params): PromptTabs => {
  const [chosenTab, setTab] = useState<PromptTab>('write');
  const [previewText, setPreviewText] = useState('');
  const [previewHeight, setPreviewHeight] = useState(0);
  const bodyRef = useRef<HTMLDivElement>(null);

  const switchTab = ({ next }: SwitchParams) => {
    if (next === 'preview') {
      setPreviewText(value);
      setPreviewHeight(bodyRef.current?.querySelector('textarea')?.offsetHeight ?? 0);
    }
    setTab(next);
  };

  return {
    tab: hasPreview ? chosenTab : 'write',
    previewText,
    previewHeight,
    bodyRef,
    switchTab,
  };
};
