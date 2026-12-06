import { useContext } from 'react';
import { DockIntakeContext, type DockIntakeSource } from '../dockIntake';

export const useDockIntake = (): DockIntakeSource | null => useContext(DockIntakeContext);
