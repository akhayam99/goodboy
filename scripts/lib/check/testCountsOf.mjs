import { existsSync, readFileSync } from 'node:fs';

export const testCountsOf = ({ reportPath }) => {
  if (!existsSync(reportPath)) {
    return { files: 0, tests: 0 };
  }
  const { testResults, numTotalTests } = JSON.parse(readFileSync(reportPath, 'utf8'));
  return { files: testResults.length, tests: numTotalTests };
};
