import { MAX_SENTENCE_WORDS } from '../constants.mjs';

export const checkMarketing = ({ fail, probe, rules }) => {
  if (probe.middot !== null) {
    fail(`a middot triplet in visible text: "${probe.middot}"`);
  }
  if (probe.shots === 0) {
    fail('no picture of the app on the page');
  }
  rules.rasters.forEach((image) =>
    fail(`a picture in main that is neither a Shot nor a Landscape: ${image}`),
  );
  rules.longSentences.forEach((message) =>
    fail(`a sentence over ${MAX_SENTENCE_WORDS} words, ${message}`),
  );
  rules.copyRepeats.forEach((message) => fail(message));
};
