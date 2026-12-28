const CONFIG_STORAGE_KEY = 'edge_deck_config_v1';

const COMMAND_TO_INDEX = {
  'focus-search-1': 0,
  'focus-search-2': 1,
  'focus-search-3': 2,
};

const handledNewTabs = new Set();

function isRawBrowserNewTab(url) {
  if (!url) return false;
  return (
    url === 'edge://newtab/' ||
    url === 'edge://newtab' ||
    url === 'chrome://newtab/' ||
    url === 'chrome://newtab'
  );
}

function isOurPage(url) {
  if (!url) return false;
  const extOrigin = chrome.runtime.getURL('');
  return isRawBrowserNewTab(url) || url.startsWith(extOrigin);
}

async function isAutoReleaseEnabled() {
  try {
    const res = await chrome.storage.local.get([CONFIG_STORAGE_KEY]);
    const cfg = res?.[CONFIG_STORAGE_KEY];
    if (cfg && cfg.profile && typeof cfg.profile.autoReleaseOmnibox === 'boolean') {
      return cfg.profile.autoReleaseOmnibox;
    }
  } catch {
    // Default true
  }
  return true;
}

// Immediately open our extension page directly when user opens a new tab,
// so keyboard focus starts inside the page and Alt+1/2/3 or "/" works instantly with zero reload.
chrome.tabs.onCreated.addListener(async (tab) => {
  if (typeof tab.id !== 'number') return;
  const targetUrl = tab.pendingUrl || tab.url || '';
  if (!isRawBrowserNewTab(targetUrl)) return;
  if (handledNewTabs.has(tab.id)) return;

  const enabled = await isAutoReleaseEnabled();
  if (!enabled) return;

  handledNewTabs.add(tab.id);
  setTimeout(() => handledNewTabs.delete(tab.id), 5000);

  try {
    // Create the focused extension tab FIRST (so removing the last tab never closes the window)
    await chrome.tabs.create({
      url: chrome.runtime.getURL('index.html'),
      index: tab.index,
      windowId: tab.windowId,
      active: tab.active,
    });
    await chrome.tabs.remove(tab.id);
  } catch {
    // Ignore if user closed the tab immediately
  }
});

chrome.commands.onCommand.addListener(async (command) => {
  const index = COMMAND_TO_INDEX[command];
  if (index === undefined) return;

  const [activeTab] = await chrome.tabs.query({
    active: true,
    currentWindow: true,
  });

  if (!activeTab || typeof activeTab.id !== 'number') return;
  if (!isOurPage(activeTab.url)) return;

  try {
    const response = await chrome.tabs.sendMessage(activeTab.id, {
      type: 'FOCUS_SEARCH_INDEX',
      index,
    });
    if (response && response.focused) {
      return;
    }
  } catch {
    // Fallback below if user disabled autoReleaseOmnibox
  }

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
    // Ignore
  }
});
