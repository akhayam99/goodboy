import { createMemoryAskBackend } from '../../../test/createMemoryAskBackend';
import { mockAskResponder } from './backends/ask/mockAskResponder';
import { askThreadsInChat } from './backends/ask/askThreadsInChat';
import { createMemoryChatBackend } from '../../../test/createMemoryChatBackend';
import { mockChatResponder } from './backends/chat/mockChatResponder';
import { mockChatSeed } from './backends/chat/mockChatSeed';
import { mockWorkSummarizer } from './backends/chat/mockWorkSummarizer';
import { mockArtifactProvenance, mockMountDiffStat } from './mockFixtureData';

export const mockRuntime = () => {
  const chat = createMemoryChatBackend({
    respond: mockChatResponder,
    seed: mockChatSeed,
    summarize: mockWorkSummarizer,
  });
  return {
    chat,
    ask: askThreadsInChat({ ask: createMemoryAskBackend({ respond: mockAskResponder }), chat }),
    fixtures: { mountDiffStat: mockMountDiffStat, artifactProvenance: mockArtifactProvenance },
  };
};
