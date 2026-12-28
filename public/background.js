const COMMAND_TO_INDEX = {
  'focus-search-1': 0,
  'focus-search-2': 1,
  'focus-search-3': 2,
};

function isOurNewTab(url) {
  if (!url) return false;
  const extOrigin = chrome.runtime.getURL('');
  return (
    url.startsWith('edge://newtab') ||
    url.startsWith('chrome://newtab') ||
    url.startsWith(extOrigin)
  );
}

chrome.commands.onCommand.addListener(async (command) => {
  const index = COMMAND_TO_INDEX[command];
  if (index === undefined) return;

  const [activeTab] = await chrome.tabs.query({
    active: true,
    currentWindow: true,
  });

  if (!activeTab || typeof activeTab.id !== 'number') return;

  // Only intercept on our new tab / extension page so we don't disrupt other sites
  if (!isOurNewTab(activeTab.url)) return;

  // 1. If the page already has document focus, switch search input directly with zero reload
  try {
    const response = await chrome.tabs.sendMessage(activeTab.id, {
      type: 'FOCUS_SEARCH_INDEX',
      index,
    });
    if (response && response.focused) {
      return;
    }
  } catch {
    // Fall through below
  }

  // 2. When Edge's omnibox holds the initial new-tab focus lock, chrome.tabs.update keeps focus
  // in the address bar. Spawning a fresh tab at the same index and removing the locked newtab
  // gives keyboard focus directly to the page content so the search input receives the cursor.
  const targetUrl = chrome.runtime.getURL(`index.html?focus=${index}`);
  await chrome.tabs.create({
    url: targetUrl,
    index: activeTab.index,
    windowId: activeTab.windowId,
    active: true,
  });
  try {
    await chrome.tabs.remove(activeTab.id);
  } catch {
    // Ignore if already closed
  }
});
