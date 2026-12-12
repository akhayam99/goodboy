import { useEffect, useState } from 'react';
import { Markdown } from '@goodboy/ui';
import { MarkdownReferenceProvider } from '../../../../MarkdownReferences/MarkdownReferenceProvider';
import { useAppStore } from '../../../../../../store';
import { seedActivityRunScene } from '../../activityRunSeed';
import { AUTO_PLAN_STORED, AUTO_SESSION } from '../../u24/autoSceneSeed';
import { markdownBlocksSceneOf } from '../markdown-blocks/markdownBlocksSeed';
import { MARKDOWN_REFERENCES_ANSWER } from './markdownReferencesAnswer';

const FRAME_WIDTH = 680;

export const MarkdownReferencesScene = () => {
  const [isReady, setIsReady] = useState(false);

  useEffect(() => {
    seedActivityRunScene();
    useAppStore.setState({
      sessionPhaseRuns: { [AUTO_SESSION.id]: markdownBlocksSceneOf().agents },
      sessionArtifacts: { [AUTO_SESSION.id]: [AUTO_PLAN_STORED] },
      drawer: null,
    });
    setIsReady(true);
  }, []);

  if (!isReady) {
    return null;
  }
  return (
    <div data-shot style={{ width: FRAME_WIDTH }}>
      <div className="bg-background p-6 text-foreground">
        <MarkdownReferenceProvider>
          <Markdown text={MARKDOWN_REFERENCES_ANSWER} />
        </MarkdownReferenceProvider>
      </div>
    </div>
  );
};
