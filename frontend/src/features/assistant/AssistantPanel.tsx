import { useState } from 'react';

import { Drawer } from '../../components/primitives/Drawer';
import { AssistantChat } from './AssistantChat';

export function AssistantPanel({ open, onClose }: { open: boolean; onClose: () => void }) {
  const [conversationId, setConversationId] = useState<number | null>(null);

  return (
    <Drawer open={open} title="Assistant" onClose={onClose}>
      <div style={{ height: 'calc(100vh - 120px)', display: 'flex', flexDirection: 'column' }}>
        <AssistantChat
          conversationId={conversationId}
          onConversationChange={setConversationId}
          compact
        />
      </div>
    </Drawer>
  );
}
