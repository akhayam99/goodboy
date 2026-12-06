import type { ComponentType } from 'react';
import { BreadcrumbsScene } from './breadcrumbs/BreadcrumbsScene';

export const U27_BREADCRUMBS_SCENES: Readonly<Record<string, ComponentType>> = {
  'u27-breadcrumbs-after-run-light': () => <BreadcrumbsScene theme="light" placeId="run" />,
  'u27-breadcrumbs-after-agent-light': () => <BreadcrumbsScene theme="light" placeId="agent" />,
  'u27-breadcrumbs-after-artifact-light': () => (
    <BreadcrumbsScene theme="light" placeId="artifact" />
  ),
};
