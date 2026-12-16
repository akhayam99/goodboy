import { useContext, useEffect } from 'react';
import { DockCellContext } from '@goodboy/ui';

type Counts = Record<string, number>;

export const probeLog: { mounts: Counts; unmounts: Counts } = { mounts: {}, unmounts: {} };

export const resetProbeLog = (): void => {
  probeLog.mounts = {};
  probeLog.unmounts = {};
};

type Props = {
  readonly sessionId: string;
  readonly isActive: boolean;
};

const Probe = ({ sessionId }: Props) => {
  useEffect(() => {
    probeLog.mounts[sessionId] = (probeLog.mounts[sessionId] ?? 0) + 1;
    return () => {
      probeLog.unmounts[sessionId] = (probeLog.unmounts[sessionId] ?? 0) + 1;
    };
  }, [sessionId]);
  return <div data-testid={`probe-${sessionId}`} />;
};

export const probeModule = () => ({ KeepAliveWorkSurface: Probe });

const ToolProbe = () => {
  const key = useContext(DockCellContext) ?? 'none';
  useEffect(() => {
    probeLog.mounts[`tool-${key}`] = (probeLog.mounts[`tool-${key}`] ?? 0) + 1;
    return () => {
      probeLog.unmounts[`tool-${key}`] = (probeLog.unmounts[`tool-${key}`] ?? 0) + 1;
    };
  }, [key]);
  return <div data-testid={`tool-${key}`} />;
};

export const toolHostNode = <ToolProbe />;
