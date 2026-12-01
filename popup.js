const scheduleEl = document.getElementById("schedule");
const sections = document.getElementById("sections");
const master = document.getElementById("enabled");

function toggle(key, checked, onChange) {
  const label = document.createElement("label");
  label.className = "switch";
  const input = document.createElement("input");
  input.type = "checkbox";
  input.checked = checked;
  input.addEventListener("change", () => {
    chrome.storage.sync.set({ [key]: input.checked });
    if (onChange) onChange(input.checked);
    else updateCounts();
  });
  label.append(input, document.createElement("span"));
  return label;
}

function updateCounts() {
  for (const details of sections.querySelectorAll("details")) {
    const boxes = details.querySelectorAll(".row input");
    const n = [...boxes].filter((b) => b.checked).length;
    details.querySelector(".count").textContent = `${n}/${boxes.length} blocked`;
  }
}

function siteOfTabUrl(url) {
  if (!url) return null;
  if (url.startsWith(chrome.runtime.getURL("blocked.html"))) {
    const i = url.indexOf("#");
    return i >= 0 ? nofypParseBlockedTarget(url.slice(i))?.site || null : null;
  }
  return nofypSiteOfUrl(url);
}

chrome.tabs.query({ active: true, currentWindow: true }, ([tab]) => {
  const current = tab && tab.url ? siteOfTabUrl(tab.url) : null;
  chrome.storage.sync.get(NOFYP_DEFAULTS, (settings) => render(settings, current));
});

function renderSchedule(settings) {
  const row = document.createElement("div");
  row.className = "row";
  const text = document.createElement("div");
  const label = document.createElement("div");
  label.className = "label";
  label.textContent = "Block all sites (8 AM – 6 PM)";
  const hint = document.createElement("div");
  hint.className = "hint";
  text.append(label, hint);

  const refreshHint = () => {
    const activeNow = nofypIsDaytimeBlocked(settings);
    hint.classList.toggle("active", activeNow);
    hint.textContent = activeNow
      ? "Active now · unlocks at 6:00 PM"
      : "Every day, including weekends";
  };

  row.append(
    text,
    toggle("daytime_block", settings.daytime_block, (checked) => {
      settings.daytime_block = checked;
      refreshHint();
    }),
  );
  scheduleEl.appendChild(row);
  refreshHint();
  return refreshHint;
}

function render(settings, current) {
  master.checked = settings.enabled;
  document.body.classList.toggle("off", !settings.enabled);
  const refreshScheduleHint = renderSchedule(settings);
  master.addEventListener("change", () => {
    settings.enabled = master.checked;
    chrome.storage.sync.set({ enabled: master.checked });
    document.body.classList.toggle("off", !master.checked);
    refreshScheduleHint();
  });

  // The site you're on goes first and starts open; the rest stay collapsed.
  // Sites with no switches (Discord: daytime block only) get no section.
  const entries = Object.entries(NOFYP_OPTIONS)
    .filter(([, { items }]) => items.length)
    .sort(([a], [b]) => (b === current) - (a === current));
  for (const [id, { name, items }] of entries) {
    const details = document.createElement("details");
    details.open = id === current;
    const summary = document.createElement("summary");
    const title = document.createElement("span");
    title.textContent = name;
    const count = document.createElement("span");
    count.className = "count";
    summary.append(title, count);
    details.appendChild(summary);

    for (const [key, label, hint] of items) {
      const row = document.createElement("div");
      row.className = "row";
      const text = document.createElement("div");
      text.textContent = label;
      if (hint) {
        const h = document.createElement("div");
        h.className = "hint";
        h.textContent = hint;
        text.appendChild(h);
      }
      row.append(text, toggle(key, settings[key]));
      details.appendChild(row);
    }
    sections.appendChild(details);
  }
  updateCounts();
}
