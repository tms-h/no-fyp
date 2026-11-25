(() => {
  const titleEl = document.getElementById("title");
  const subEl = document.getElementById("sub");
  const statusEl = document.getElementById("status");
  const actionsEl = document.getElementById("actions");
  const continueEl = document.getElementById("continue");

  const target = nofypParseBlockedTarget(location.hash);
  const siteName = target ? target.siteName : null;

  let settings = { ...NOFYP_DEFAULTS };
  let redirecting = false;

  async function redirectToTarget() {
    if (!target || redirecting) return;
    redirecting = true;
    try {
      await chrome.runtime.sendMessage({ type: "sync" });
    } catch {
      // Service worker may already be synced.
    }
    location.replace(target.url);
  }

  function render(allowAutoRedirect) {
    const blocked = nofypIsDaytimeBlocked(settings);
    if (blocked) {
      document.title = siteName ? `${siteName} blocked — No FYP` : "Blocked — No FYP";
      titleEl.textContent = siteName ? `${siteName} is blocked` : "Site blocked";
      subEl.textContent = "Blocked every day from 8:00 AM to 6:00 PM.";
      const remaining = nofypNextBoundary(new Date()).getTime() - Date.now();
      statusEl.textContent = `Unlocks at 6:00 PM (${nofypFormatRemaining(remaining)})`;
      statusEl.hidden = false;
      actionsEl.hidden = true;
      return;
    }

    // Ensure DNR rules are cleared before letting the user continue.
    chrome.runtime.sendMessage({ type: "sync" }).catch(() => {});

    if (allowAutoRedirect && target && document.visibilityState === "visible") {
      redirectToTarget();
      return;
    }

    document.title = siteName ? `${siteName} unblocked — No FYP` : "Unblocked — No FYP";
    titleEl.textContent = siteName ? `${siteName} is unblocked` : "Unblocked";
    subEl.textContent = "Outside the 8:00 AM – 6:00 PM block window.";
    statusEl.hidden = true;
    if (target) {
      continueEl.href = target.url;
      continueEl.textContent = `Continue to ${siteName}`;
      actionsEl.hidden = false;
    }
  }

  continueEl.addEventListener("click", (e) => {
    if (!target) return;
    e.preventDefault();
    redirectToTarget();
  });

  chrome.storage.sync.get(NOFYP_DEFAULTS, (stored) => {
    settings = { ...NOFYP_DEFAULTS, ...stored };
    render(true);
    setInterval(() => render(false), 15000);
  });

  chrome.storage.onChanged.addListener((changes, area) => {
    if (area !== "sync") return;
    for (const [key, { newValue }] of Object.entries(changes)) {
      settings[key] = newValue;
    }
    render(true);
  });
})();
