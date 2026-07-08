import { useState } from 'react';
import MediaBrowser from './MediaBrowser';
import TransitionsPanel from './TransitionsPanel';

const TABS = ['Media Browser', 'Effects'] as const;
type Tab = (typeof TABS)[number];

export default function LeftPanel() {
  const [activeTab, setActiveTab] = useState<Tab>('Media Browser');

  return (
    <div className="flex h-full min-h-0 w-72 shrink-0 flex-col border-r border-border bg-panel">
      <div className="flex shrink-0 border-b border-border">
        {TABS.map((tab) => (
          <button
            key={tab}
            type="button"
            onClick={() => setActiveTab(tab)}
            className={`flex-1 px-2 py-2 text-sm ${
              activeTab === tab
                ? 'border-b-2 border-accent text-text-primary'
                : 'text-text-secondary hover:text-text-primary'
            }`}
          >
            {tab}
          </button>
        ))}
      </div>
      <div className="flex-1 min-h-0">
        {activeTab === 'Media Browser' ? <MediaBrowser /> : <TransitionsPanel />}
      </div>
    </div>
  );
}
