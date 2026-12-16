import { Chip } from '@goodboy/ui';
import type { VoiceHistorySource } from '@goodboy/types';
import { languageNameOf } from '../languageNameOf';

type Props = {
  readonly source: VoiceHistorySource;
  readonly language: string | null;
};

export const VoiceTag = ({ source, language }: Props) => {
  const isTyped = source === 'typed';
  const tag = isTyped ? 'Typed' : (language ?? '').toUpperCase();
  if (tag === '') {
    return null;
  }
  const name = isTyped ? 'Typed' : (languageNameOf({ code: language }) ?? tag);
  return <Chip tone="neutral" kind="id" bordered={false} label={tag} ariaLabel={name} />;
};
