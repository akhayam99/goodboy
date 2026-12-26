import { useEffect, useState } from 'react';
import type { ArtifactId } from '@goodboy/types';
import { loadArtifactRevision } from '../../../../../artifacts/artifacts';
import type { PlanStep } from '../../planStep';
import { planStepMarksOf, type PlanStepMark } from '../../planStepMarksOf';
import { stepsOfRevision } from '../../stepsOfRevision';

type Params = {
  readonly artifactId: ArtifactId;
  readonly revision: number;
  readonly steps: ReadonlyArray<PlanStep>;
};

type Loaded = Readonly<{
  artifactId: ArtifactId;
  revision: number;
  before: ReadonlyArray<PlanStep>;
}>;

const NO_MARKS: ReadonlyArray<PlanStepMark | null> = [];

export const usePlanStepMarks = ({
  artifactId,
  revision,
  steps,
}: Params): ReadonlyArray<PlanStepMark | null> => {
  const [loaded, setLoaded] = useState<Loaded | null>(null);

  const hasSteps = steps.length > 0;

  useEffect(() => {
    if (revision < 2 || !hasSteps) {
      return;
    }
    let isCurrent = true;
    loadArtifactRevision({ artifactId, revision: revision - 1 })
      .then((stored) => {
        const before = stepsOfRevision({ revision: stored });
        if (isCurrent && before.length > 0) {
          setLoaded({ artifactId, revision, before });
        }
      })
      .catch(() => {
        if (isCurrent) {
          setLoaded(null);
        }
      });
    return () => {
      isCurrent = false;
    };
  }, [artifactId, revision, hasSteps]);

  if (loaded === null || loaded.artifactId !== artifactId || loaded.revision !== revision) {
    return NO_MARKS;
  }
  return planStepMarksOf({ steps, before: loaded.before });
};
