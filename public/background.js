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

  try {
    const response = await chrome.tabs.sendMessage(activeTab.id, {
      type: 'FOCUS_SEARCH_INDEX',
      index,
    });
    if (response && response.focused) {
      return;
    }
  } catch {
    // Fall through to navigation-assisted focus release below
  }

  // If browser omnibox still holds the focus lock on a fresh new tab,
  // navigating to our own extension URL with ?focus=N releases the omnibox lock cleanly.
  const targetUrl = chrome.runtime.getURL(`index.html?focus=${index}`);
  await chrome.tabs.update(activeTab.id, { url: targetUrl });
});
