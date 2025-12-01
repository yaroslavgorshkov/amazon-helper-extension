const openTabs = new Set();

chrome.runtime.onMessage.addListener((msg, sender) => {
    if (msg?.action !== 'toggle-sidepanel') return;

    const tabId = sender.tab?.id;
    if (!tabId) return;

    if (openTabs.has(tabId)) {
        chrome.sidePanel.setOptions({ tabId, enabled: false }, () => {
            if (chrome.runtime.lastError) {
                console.warn(
                    'sidePanel setOptions (close) error:',
                    chrome.runtime.lastError
                );
                return;
            }
            openTabs.delete(tabId);
        });
    } else {
        chrome.sidePanel.setOptions(
            { tabId, path: 'sidepanel.html', enabled: true },
            () => {
                if (chrome.runtime.lastError) {
                    console.warn(
                        'sidePanel setOptions (open) error:',
                        chrome.runtime.lastError
                    );
                    return;
                }

                chrome.sidePanel.open({ tabId }, () => {
                    if (chrome.runtime.lastError) {
                        console.warn(
                            'sidePanel open error:',
                            chrome.runtime.lastError
                        );
                        return;
                    }
                    openTabs.add(tabId);
                });
            }
        );
    }
});
