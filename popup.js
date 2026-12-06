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

const pad2 = (n) => String(n).padStart(2, "0");
const toTimeValue = (minutes) => `${pad2(Math.floor(minutes / 60))}:${pad2(minutes % 60)}`;
const fromTimeValue = (value) => {
  const m = /^(\d{2}):(\d{2})/.exec(value || "");
  return m ? Number(m[1]) * 60 + Number(m[2]) : null;
};

function renderSchedule(settings) {
  const row = document.createElement("div");
  row.className = "row";
  const text = document.createElement("div");
  const label = document.createElement("div");
  label.className = "label";
  label.textContent = "Block all sites on a schedule";
  const hint = document.createElement("div");
  hint.className = "hint";
  text.append(label, hint);

  const refreshHint = () => {
    const now = new Date();
    const activeNow = nofypIsScheduleBlocked(settings, now);
    hint.classList.toggle("active", activeNow);
    if (activeNow) {
      const next = nofypNextScheduleChange(settings, now);
      hint.textContent = next ? `Active now · unlocks ${nofypFormatWhen(next, now)}` : "Active now";
    } else {
      const desc = nofypDescribeSchedule(settings);
      hint.textContent = desc.charAt(0).toUpperCase() + desc.slice(1);
    }
    editor.classList.toggle("off", !settings.daytime_block);
  };

  const save = (changes) => {
    Object.assign(settings, changes);
    chrome.storage.sync.set(changes);
    refreshHint();
  };

  // From [08:00] to [18:00], then one button per day, Monday first.
  const editor = document.createElement("div");
  editor.className = "schedule-editor";
  const times = document.createElement("div");
  times.className = "times";
  const timeInput = (key, ariaLabel) => {
    const input = document.createElement("input");
    input.type = "time";
    input.step = 300;
    input.value = toTimeValue(nofypSchedule(settings)[key === "block_start" ? "start" : "end"]);
    input.setAttribute("aria-label", ariaLabel);
    input.addEventListener("change", () => {
      const minutes = fromTimeValue(input.value);
      if (minutes == null) return;
      save({ [key]: minutes });
    });
    // A cleared field keeps its old value instead of saving nothing.
    input.addEventListener("blur", () => {
      if (fromTimeValue(input.value) == null) {
        input.value = toTimeValue(nofypSchedule(settings)[key === "block_start" ? "start" : "end"]);
      }
    });
    return input;
  };
  times.append("From", timeInput("block_start", "Block starts at"), "to", timeInput("block_end", "Block ends at"));

  const days = document.createElement("div");
  days.className = "days";
  for (const day of [1, 2, 3, 4, 5, 6, 0]) {
    const button = document.createElement("button");
    button.type = "button";
    button.textContent = NOFYP_DAY_NAMES[day].charAt(0);
    button.title = NOFYP_DAY_NAMES[day];
    const pressed = () => nofypSchedule(settings).days.includes(day);
    button.setAttribute("aria-pressed", String(pressed()));
    button.addEventListener("click", () => {
      const current = nofypSchedule(settings).days;
      const next = pressed() ? current.filter((d) => d !== day) : [...current, day].sort();
      button.setAttribute("aria-pressed", String(!pressed()));
      save({ block_days: next });
    });
    days.appendChild(button);
  }
  editor.append(times, days);

  row.append(
    text,
    toggle("daytime_block", settings.daytime_block, (checked) => {
      settings.daytime_block = checked;
      refreshHint();
    }),
  );
  scheduleEl.append(row, editor);
  refreshHint();
  setInterval(refreshHint, 30000);
  return refreshHint;
}

function render(settings, current) {
  master.checked = settings.enabled;
  document.body.classList.toggle("off", !settings.enabled);
  const refreshScheduleHint = renderSchedule(settings);
  // Settings can change from another synced Chrome while the popup is open.
  chrome.storage.onChanged.addListener((changes, area) => {
    if (area !== "sync") return;
    for (const [key, { newValue }] of Object.entries(changes)) settings[key] = newValue ?? NOFYP_DEFAULTS[key];
    refreshScheduleHint();
  });
  master.addEventListener("change", () => {
    settings.enabled = master.checked;
    chrome.storage.sync.set({ enabled: master.checked });
    document.body.classList.toggle("off", !master.checked);
    refreshScheduleHint();
  });

  // The site you're on goes first and starts open; the rest stay collapsed.
  // Sites with no switches (Discord: scheduled block only) get no section.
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
