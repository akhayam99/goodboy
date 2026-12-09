import { useEffect, useState } from 'react';
import { FindBar, type FindBarKeyParams, type FindBarStepParams } from '@goodboy/ui';
import { findSummaryOf } from '../../utils/findSummaryOf';
import { terminalFindKey } from './terminalFindKey';

export type TerminalFindResults = {
  readonly index: number;
  readonly count: number;
};

export type TerminalFindController = {
  readonly findNext: (term: string) => void;
  readonly findPrevious: (term: string) => void;
  readonly clear: () => void;
  readonly onResults: (listener: (results: TerminalFindResults) => void) => () => void;
};

type SummaryParams = {
  readonly term: string;
  readonly results: TerminalFindResults | null;
};

const findStatusOf = ({ term, results }: SummaryParams): string => {
  if (term.length === 0 || results === null) {
    return '';
  }
  return findSummaryOf({ count: results.count, index: results.index });
};

type Props = {
  readonly controller: TerminalFindController;
  readonly step: number;
  readonly onClose: () => void;
};

export const TerminalFindBar = ({ controller, step, onClose }: Props) => {
  const [term, setTerm] = useState('');
  const [results, setResults] = useState<TerminalFindResults | null>(null);

  useEffect(() => controller.onResults(setResults), [controller]);

  useEffect(() => {
    if (term.length === 0) {
      controller.clear();
      setResults(null);
      return;
    }
    controller.findNext(term);
  }, [controller, term]);

  useEffect(() => () => controller.clear(), [controller]);

  const walk = ({ isBackwards }: FindBarStepParams) => {
    if (term.length === 0) {
      return;
    }
    if (isBackwards) {
      controller.findPrevious(term);
      return;
    }
    controller.findNext(term);
  };

  const handleKeyDown = ({ event }: FindBarKeyParams) => {
    const key = terminalFindKey({ event: event.nativeEvent, isOpen: true });
    if (key === 'open') {
      event.preventDefault();
      event.stopPropagation();
      event.currentTarget.select();
      return;
    }
    if (key === 'next' || key === 'previous') {
      event.preventDefault();
      event.stopPropagation();
      walk({ isBackwards: key === 'previous' });
    }
  };

  const isEmpty = term.length === 0;

  return (
    <FindBar
      label="Find in terminal"
      placeholder="Find in scrollback"
      value={term}
      summary={findStatusOf({ term, results })}
      isSummaryMuted={results?.count === 0}
      canStep={!isEmpty}
      placement="pane"
      focusStep={step}
      onChange={({ value }) => setTerm(value)}
      onStep={walk}
      onClose={onClose}
      onKeyDown={handleKeyDown}
    />
  );
};
