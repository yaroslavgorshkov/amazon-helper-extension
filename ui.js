// ----------------------------
// LOADING UI STATE
// ----------------------------
async function syncUIState() {
    const isEnabled = await getState();
    document.getElementById('ext-toggle').checked = isEnabled;

    chrome.storage.local.get(
        [
            'filter_bsr',
            'filter_days',
            'hide_blacklist',
            'sort_enabled',
            'sort_direction',
        ],
        (res) => {
            document.getElementById('ext-bsr-input').value =
                res.filter_bsr ?? '';

            document.getElementById('ext-days-input').value =
                res.filter_days ?? '';

            document.getElementById('ext-blacklist-hide').checked =
                res.hide_blacklist ?? false;

            document.getElementById('ext-sort-enabled').checked =
                res.sort_enabled ?? false;

            const sortBtn = document.getElementById('ext-sort-direction');
            sortBtn.disabled = !res.sort_enabled;
            sortBtn.textContent = res.sort_direction === 'desc' ? '↓' : '↑';
        }
    );
}

setTimeout(syncUIState, 300);

// -------------------------------
// CORRECT PARSING OF NUMBERS
// -------------------------------
function parseNumericInput(value) {
    if (!value || value.trim() === '') return null;
    const num = Number(value.trim());
    return isNaN(num) ? null : num;
}

// -----------------------------------------
// APPLY FILTERS - a logic trigger
// -----------------------------------------
document.addEventListener('click', async (e) => {
    if (e.target.id !== 'ext-apply-filters') return;

    const bsrInput = document.getElementById('ext-bsr-input').value;
    const daysInput = document.getElementById('ext-days-input').value;

    const hideBlacklist = document.getElementById('ext-blacklist-hide').checked;
    const metricsEnabled = document.getElementById('ext-toggle').checked;

    const bsr = parseNumericInput(bsrInput);
    const days = parseNumericInput(daysInput);

    const sortEnabled = document.getElementById('ext-sort-enabled').checked;
    const sortDirection =
        document.getElementById('ext-sort-direction').textContent === '↓'
            ? 'desc'
            : 'asc';

    await chrome.storage.local.set({
        filter_bsr: bsr,
        filter_days: days,
        hide_blacklist: hideBlacklist,
        sort_enabled: sortEnabled,
        sort_direction: sortDirection,
    });

    await setState(metricsEnabled);

    document.dispatchEvent(new CustomEvent('ext-apply-filters'));
});

// -----------------------------------------
// UI LOGIC OF SORTING BUTTONS
// -----------------------------------------
setTimeout(() => {
    const sortToggle = document.getElementById('ext-sort-enabled');
    const sortBtn = document.getElementById('ext-sort-direction');

    if (!sortToggle || !sortBtn) return;

    sortToggle.addEventListener('change', async (e) => {
        const enabled = e.target.checked;
        sortBtn.disabled = !enabled;
        await chrome.storage.local.set({ sort_enabled: enabled });
    });

    sortBtn.addEventListener('click', async () => {
        const current = sortBtn.textContent === '↓' ? 'desc' : 'asc';
        const next = current === 'asc' ? 'desc' : 'asc';
        sortBtn.textContent = next === 'asc' ? '↑' : '↓';
        await chrome.storage.local.set({ sort_direction: next });
    });

    const btn = document.getElementById('ext-open-sidepanel');
    if (btn) {
        btn.addEventListener('click', () => {
            chrome.runtime.sendMessage({ action: 'toggle-sidepanel' });
        });
    }
}, 500);

// -----------------------------------------
// The UI accepts the command “sidepanel-open”
// and opens the panel itself (Chrome requires this!)
// -----------------------------------------
chrome.runtime.onMessage.addListener(async (msg) => {
    if (msg.action === 'sidepanel-open') {
        const tab = await chrome.tabs.getCurrent();

        await chrome.sidePanel.open({
            tabId: tab?.id,
        });
    }
});
