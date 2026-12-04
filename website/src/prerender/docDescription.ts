import { clipText } from './clipText';
import type { FeatureDoc } from './FEATURE_DOCS';

type Params = {
  readonly doc: FeatureDoc;
};

const SHORT_INTRO = 110;

export const docDescription = ({ doc }: Params) => {
  const headings = doc.headings.slice(0, 4);
  const topics = headings.join(', ');
  if (doc.intro === '') {
    return clipText({ text: `${doc.title} in Goodboy: ${topics} and more.` });
  }
  return clipText({
    text:
      doc.intro.length < SHORT_INTRO && topics !== ''
        ? `${doc.intro} Covers ${topics}.`
        : doc.intro,
    topics: headings,
  });
};
