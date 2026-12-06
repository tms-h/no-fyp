importScripts("settings.js");

const RULE_ID_MAIN_FRAME = 1;
const RULE_ID_SUB_FRAME = 2;
const ALL_RULE_IDS = [RULE_ID_MAIN_FRAME, RULE_ID_SUB_FRAME];

const ALARM_BOUNDARY = "nofyp-daytime-boundary";
const ALARM_HEARTBEAT = "nofyp-daytime-heartbeat";

// Settings that change whether the scheduled block is on right now.
const SCHEDULE_KEYS = ["enabled", "daytime_block", "block_start", "block_end", "block_days"];

function buildBlockRules() {
  return [
    {
      id: RULE_ID_MAIN_FRAME,
      priority: 1,
      action: {
        type: "redirect",
        redirect: {
          regexSubstitution: chrome.runtime.getURL("blocked.html") + "#\\0",
        },
      },
      condition: {
        requestDomains: NOFYP_BLOCKED_DOMAINS,
        excludedRequestDomains: NOFYP_NEVER_BLOCKED_DOMAINS,
        regexFilter: "^.*$",
        resourceTypes: ["main_frame"],
      },
    },
    {
      id: RULE_ID_SUB_FRAME,
      priority: 1,
      action: { type: "block" },
      condition: {
        requestDomains: NOFYP_BLOCKED_DOMAINS,
        excludedRequestDomains: NOFYP_NEVER_BLOCKED_DOMAINS,
        resourceTypes: ["sub_frame"],
      },
    },
  ];
}

let syncChain = Promise.resolve();

function scheduleSync(forceRefresh = false) {
  syncChain = syncChain.then(
    () => sync(forceRefresh),
    () => sync(forceRefresh),
  );
  return syncChain;
}

async function ensureAlarms(settings) {
  const next = nofypNextScheduleChange(settings, new Date());
  // Fire 500 ms after the change so local time is clearly past it.
  if (next) await chrome.alarms.create(ALARM_BOUNDARY, { when: next.getTime() + 500 });
  else await chrome.alarms.clear(ALARM_BOUNDARY);
  const heartbeat = await chrome.alarms.get(ALARM_HEARTBEAT);
  if (!heartbeat) {
    await chrome.alarms.create(ALARM_HEARTBEAT, { periodInMinutes: 1 });
  }
}

async function enforceOpenTabs() {
  const tabs = await chrome.tabs.query({ url: NOFYP_BLOCKED_PATTERNS });
  for (const tab of tabs) {
    if (tab.id == null || !tab.url) continue;
    if (nofypIsNeverBlocked(new URL(tab.url).hostname)) continue;
    chrome.tabs.update(tab.id, { url: nofypBlockedPageUrl(tab.url) }).catch(() => {});
  }
}

async function sync(forceRefresh = false) {
  const stored = await chrome.storage.sync.get(NOFYP_DEFAULTS);
  const settings = { ...NOFYP_DEFAULTS, ...stored };
  await ensureAlarms(settings);
  const blocked = nofypIsScheduleBlocked(settings);

  const existing = await chrome.declarativeNetRequest.getDynamicRules();
  const active =
    existing.length === ALL_RULE_IDS.length &&
    ALL_RULE_IDS.every((id) => existing.some((r) => r.id === id));

  if (forceRefresh || blocked !== active) {
    await chrome.declarativeNetRequest.updateDynamicRules({
      removeRuleIds: existing.map((r) => r.id),
      addRules: blocked ? buildBlockRules() : [],
    });
  }

  if (blocked) {
    await enforceOpenTabs();
  }
}

chrome.runtime.onInstalled.addListener(() => {
  scheduleSync(true);
});

chrome.runtime.onStartup.addListener(() => {
  scheduleSync(true);
});

chrome.alarms.onAlarm.addListener(() => {
  scheduleSync(false);
});

chrome.storage.onChanged.addListener((changes, area) => {
  if (area !== "sync") return;
  if (SCHEDULE_KEYS.some((key) => key in changes)) {
    scheduleSync(false);
  }
});

chrome.runtime.onMessage.addListener((msg, _sender, sendResponse) => {
  if (msg && msg.type === "sync") {
    scheduleSync(false)
      .then(() => sendResponse({ ok: true }))
      .catch(() => sendResponse({ ok: false }));
    return true;
  }
});
