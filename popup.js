const sections = document.getElementById("sections");
const master = document.getElementById("enabled");

function toggle(key, checked) {
  const label = document.createElement("label");
  label.className = "switch";
  const input = document.createElement("input");
  input.type = "checkbox";
  input.checked = checked;
  input.addEventListener("change", () => {
    chrome.storage.sync.set({ [key]: input.checked });
    updateCounts();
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

const DOMAINS = {
  yt: ["youtube.com"],
  tt: ["tiktok.com"],
  rd: ["reddit.com"],
  ig: ["instagram.com"],
  x: ["x.com", "twitter.com"],
  li: ["linkedin.com"],
  tw: ["twitch.tv"],
  fb: ["facebook.com"],
  cc: ["chess.com"],
};

function siteOf(url) {
  let host;
  try {
    host = new URL(url).hostname;
  } catch {
    return null;
  }
  const match = Object.entries(DOMAINS).find(([, domains]) =>
    domains.some((d) => host === d || host.endsWith("." + d)),
  );
  return match ? match[0] : null;
}

chrome.tabs.query({ active: true, currentWindow: true }, ([tab]) => {
  const current = tab && tab.url ? siteOf(tab.url) : null;
  chrome.storage.sync.get(NOFYP_DEFAULTS, (settings) => render(settings, current));
});

function render(settings, current) {
  master.checked = settings.enabled;
  document.body.classList.toggle("off", !settings.enabled);
  master.addEventListener("change", () => {
    chrome.storage.sync.set({ enabled: master.checked });
    document.body.classList.toggle("off", !master.checked);
  });

  // The site you're on goes first and starts open; the rest stay collapsed.
  const entries = Object.entries(NOFYP_OPTIONS).sort(([a], [b]) => (b === current) - (a === current));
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
