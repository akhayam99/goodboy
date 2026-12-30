import { ThemedScene } from '../../u37/ThemedScene';
import { WordHintForm } from './WordHintForm';

type Props = {
  readonly field: 'area' | 'line';
  readonly theme: 'light' | 'dark';
  readonly word?: string;
};

export const WordHintScene = ({ field, theme, word = 'Harborline' }: Props) => (
  <ThemedScene theme={theme}>
    <WordHintForm field={field} word={word} />
  </ThemedScene>
);
