import type { SliceDeps } from '../../slice-types';
import { requestWireframeChange } from './requestWireframeChange';

export const createWireframeChangeActions = ({ set, get }: SliceDeps) => ({
  requestWireframeChange: requestWireframeChange(set, get),
});
