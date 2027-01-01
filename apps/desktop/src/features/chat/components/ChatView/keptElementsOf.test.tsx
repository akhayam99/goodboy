// @vitest-environment happy-dom
import { describe, expect, it } from 'vitest';
import { keptElementsOf, type KeptElements } from './keptElementsOf';

const press = () => undefined;

const Row = ({ text }: { readonly text: string; readonly onPress: () => void }) => <p>{text}</p>;

const turn = ({ words }: { readonly words: ReadonlyArray<string> }) => (
  <li key="turn" data-turn="">
    <ul>
      {words.map((word) => (
        <li key={word}>
          <Row text={word} onPress={press} />
        </li>
      ))}
    </ul>
  </li>
);

describe('keptElementsOf', () => {
  it('hands back the element of a turn that says the same, so React skips it', () => {
    const kept: KeptElements = new Map();
    const [first] = keptElementsOf({ kept, nodes: [turn({ words: ['one', 'two'] })] });
    const [again] = keptElementsOf({ kept, nodes: [turn({ words: ['one', 'two'] })] });

    expect(again).toBe(first);
  });

  it('takes the new element when a word deep inside changed, and keeps that one', () => {
    const kept: KeptElements = new Map();
    const [first] = keptElementsOf({ kept, nodes: [turn({ words: ['one', 'two'] })] });
    const [changed] = keptElementsOf({ kept, nodes: [turn({ words: ['one', 'three'] })] });
    const [again] = keptElementsOf({ kept, nodes: [turn({ words: ['one', 'three'] })] });

    expect(changed).not.toBe(first);
    expect(again).toBe(changed);
  });

  it('forgets an element that is no longer drawn', () => {
    const kept: KeptElements = new Map();
    void keptElementsOf({ kept, nodes: [turn({ words: ['one'] })] });
    void keptElementsOf({ kept, nodes: [] });

    expect(kept.size).toBe(0);
  });
});
