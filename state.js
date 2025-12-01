const EXT_STATE_KEY = 'ext_enabled';

async function getState() {
    return new Promise((resolve) => {
        chrome.storage.local.get([EXT_STATE_KEY], (res) => {
            resolve(res[EXT_STATE_KEY] ?? true);
        });
    });
}

async function setState(enabled) {
    return new Promise((resolve) => {
        chrome.storage.local.set({ [EXT_STATE_KEY]: enabled }, resolve);
    });
}

function clearMetrics() {
    document.querySelectorAll('.ext-bsr-block').forEach((el) => el.remove());
}
