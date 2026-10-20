(() => {
  if (window.top !== window || document.documentElement.dataset.nofypRunning) return;
  document.documentElement.dataset.nofypRunning = "1";

  const host = location.hostname;
  const SITES = {
    "youtube.com": "yt",
    "tiktok.com": "tt",
    "reddit.com": "rd",
    "instagram.com": "ig",
    "x.com": "x",
    "twitter.com": "x",
    "linkedin.com": "li",
    "twitch.tv": "tw",
    "facebook.com": "fb",
  };
  const site = Object.entries(SITES).find(([domain]) => host === domain || host.endsWith("." + domain))[1];
  const root = document.documentElement;
  let settings = { ...NOFYP_DEFAULTS };
  let lastHref = null;

  const on = (key) => settings.enabled && settings[key];

  // ---- Which pages are feeds that get replaced entirely ----

  function blockedReason(path) {
    if (site === "yt") {
      if (on("yt_home") && (path === "/" || path === "/index")) return "Home feed hidden";
      if (on("yt_explore") && /^\/(feed\/(trending|explore)|gaming)(\/|$)/.test(path)) return "Explore hidden";
      if (on("yt_shorts") && path === "/feed/shorts") return "Shorts hidden";
    }
    if (site === "tt") {
      if (on("tt_fyp") && /^\/(foryou)?\/?$/.test(path)) return "For You page hidden";
      if (on("tt_explore") && /^\/explore(\/|$)/.test(path)) return "Explore hidden";
      if (on("tt_live") && /^\/live(\/|$)/.test(path)) return "LIVE hidden";
      if (on("tt_following") && /^\/following(\/|$)/.test(path)) return "Following feed hidden";
    }
    if (site === "ig") {
      if (on("ig_reels") && /^\/reels(\/|$)/.test(path)) return "Reels hidden";
      if (on("ig_explore") && /^\/explore\/?$/.test(path)) return "Explore hidden";
    }
    if (site === "x") {
      if (on("x_explore") && /^\/explore(\/|$)/.test(path)) return "Explore hidden";
    }
    if (site === "li") {
      if (on("li_feed") && /^\/feed\/?$/.test(path)) return "Feed hidden";
    }
    if (site === "tw") {
      if (on("tw_home") && path === "/") return "Front page hidden";
      if (on("tw_browse") && /^\/directory\/?$/.test(path)) return "Browse hidden";
    }
    if (site === "fb") {
      if (on("fb_feed") && /^\/(home\.php)?$/.test(path)) return "Feed hidden";
      if (on("fb_reels") && /^\/(reels?|watch)(\/|$)/.test(path)) return "Reels & Watch hidden";
    }
    if (site === "rd") {
      if (on("rd_home") && /^\/(best|hot|new|top|rising)?\/?$/.test(path)) return "Home feed hidden";
      if (on("rd_popular") && /^\/(r\/(popular|all)|explore|news)(\/|$)/.test(path)) return "Feed hidden";
    }
    return null;
  }

  const SITE_INFO = {
    yt: {
      name: "YouTube",
      search: (q) => `/results?search_query=${encodeURIComponent(q)}`,
      links: () => [
        ["Subscriptions", "/feed/subscriptions"],
        ["Watch later", "/playlist?list=WL"],
        ["Playlists", "/feed/playlists"],
        ["History", "/feed/history"],
      ],
    },
    tt: {
      name: "TikTok",
      search: (q) => `/search?q=${encodeURIComponent(q)}`,
      links: () => [
        ...(settings.tt_following ? [] : [["Following", "/following"]]),
        ["Messages", "/messages"],
        ["Upload", "/tiktokstudio/upload"],
      ],
    },
    rd: {
      name: "Reddit",
      search: (q) => `/search/?q=${encodeURIComponent(q)}`,
      links: () => [
        ["Your communities", "/subreddits/mine/"],
        ["Saved", "/user/me/saved/"],
        ["Inbox", "/message/inbox/"],
      ],
    },
    ig: {
      name: "Instagram",
      search: null,
      links: () => [
        ["Home (stories)", "/"],
        ["Messages", "/direct/inbox/"],
        ["Notifications", "/notifications/"],
      ],
    },
    x: {
      name: "X",
      search: (q) => `/search?q=${encodeURIComponent(q)}&src=typed_query`,
      links: () => [
        ["Following", "/home"],
        ["Messages", "/messages"],
        ["Notifications", "/notifications"],
        ["Bookmarks", "/i/bookmarks"],
      ],
    },
    li: {
      name: "LinkedIn",
      search: (q) => `/search/results/all/?keywords=${encodeURIComponent(q)}`,
      links: () => [
        ["Messaging", "/messaging/"],
        ["Notifications", "/notifications/"],
        ["Jobs", "/jobs/"],
        ["My network", "/mynetwork/"],
        ["Profile", "/in/me/"],
      ],
    },
    tw: {
      name: "Twitch",
      search: (q) => `/search?term=${encodeURIComponent(q)}`,
      links: () => [["Following", "/directory/following"]],
    },
    fb: {
      name: "Facebook",
      search: (q) => `/search/top/?q=${encodeURIComponent(q)}`,
      links: () => [
        ["Messages", "/messages/"],
        ["Notifications", "/notifications/"],
        ["Groups", "/groups/joins/"],
        ["Marketplace", "/marketplace/"],
        ["Profile", "/me/"],
      ],
    },
  };

  // ---- Overlay shown on blocked pages ----

  let overlay = null;

  function buildOverlay(reason) {
    const info = SITE_INFO[site];
    const el = document.createElement("div");
    el.id = "nofyp-overlay";
    el.innerHTML = `
      <div class="nofyp-box">
        <div class="nofyp-title"></div>
        <div class="nofyp-sub"></div>
        <form class="nofyp-search"><input type="search" autocomplete="off" spellcheck="false"></form>
        <div class="nofyp-links"></div>
      </div>`;
    el.querySelector(".nofyp-title").textContent = reason;
    const form = el.querySelector("form");
    if (info.search) {
      el.querySelector(".nofyp-sub").textContent = `Search ${info.name} for what you actually came for.`;
      const input = form.querySelector("input");
      input.placeholder = `Search ${info.name}`;
      form.addEventListener("submit", (e) => {
        e.preventDefault();
        const q = input.value.trim();
        if (q) location.href = info.search(q);
      });
    } else {
      el.querySelector(".nofyp-sub").textContent = "Go somewhere on purpose instead.";
      form.remove();
    }
    // Keep the site's own keyboard shortcuts (e.g. TikTok arrow keys) from firing underneath.
    for (const type of ["keydown", "keyup", "keypress", "wheel"]) {
      el.addEventListener(type, (e) => e.stopPropagation());
    }
    const links = el.querySelector(".nofyp-links");
    for (const [label, href] of info.links()) {
      const a = document.createElement("a");
      a.textContent = label;
      a.href = href;
      links.appendChild(a);
    }
    return el;
  }

  function showOverlay(reason) {
    if (overlay && overlay.dataset.reason === reason && overlay.isConnected) return;
    hideOverlay();
    overlay = buildOverlay(reason);
    overlay.dataset.reason = reason;
    root.setAttribute("data-nofyp-blocked", "");
    const mount = () => {
      document.body.appendChild(overlay);
      overlay.querySelector("input")?.focus();
    };
    if (document.body) mount();
    else document.addEventListener("DOMContentLoaded", mount, { once: true });
  }

  function hideOverlay() {
    root.removeAttribute("data-nofyp-blocked");
    if (overlay) overlay.remove();
    overlay = null;
  }

  // ---- Per-route handling ----

  function route() {
    const path = location.pathname;

    if (site === "yt" && on("yt_shorts")) {
      const m = path.match(/^\/shorts\/([\w-]+)/);
      if (m) {
        location.replace(`/watch?v=${m[1]}`);
        return;
      }
    }

    if (site === "ig") root.toggleAttribute("data-nofyp-ig-home", path === "/");

    const reason = blockedReason(path);
    if (reason) showOverlay(reason);
    else hideOverlay();
  }

  // ---- CSS toggles: each enabled option becomes an attribute on <html> ----

  function applyAttributes() {
    for (const key of Object.keys(NOFYP_DEFAULTS)) {
      if (!key.startsWith(site + "_")) continue;
      if (on(key)) root.setAttribute(`data-nofyp-${key}`, "");
      else root.removeAttribute(`data-nofyp-${key}`);
    }
  }

  function apply() {
    applyAttributes();
    lastHref = location.href;
    route();
  }

  // ---- Things CSS can't do ----

  function tick() {
    if (location.href !== lastHref) {
      lastHref = location.href;
      route();
    }
    if (overlay && !overlay.isConnected && document.body) {
      document.body.appendChild(overlay);
    }
    // Feeds behind the overlay autoplay, sometimes with sound.
    if (overlay && site !== "yt") {
      document.querySelectorAll("video").forEach((v) => v.paused || v.pause());
    }
    if (site === "ig" && location.pathname === "/") {
      hideInstagramFeed();
      tagSuggestedPosts();
    }
    if (site === "x") forceFollowingTab();
    if (site === "yt" && on("yt_autoplay")) {
      const toggle = document.querySelector('.ytp-autonav-toggle-button[aria-checked="true"]');
      if (toggle && toggle.offsetParent) toggle.click();
    }
  }

  // Instagram's home page has the stories tray and the post feed side by side in
  // the DOM with obfuscated classes. Hide the outermost wrapper around the posts
  // that doesn't also contain the stories tray.
  function hideInstagramFeed() {
    if (!on("ig_feed_all")) return;
    const stories = document.querySelector("main ul");
    // Posts used to be <article>s; now they're plain divs, so also find them by their buttons.
    const post = document.querySelector(
      ':is(main article, main svg[aria-label="Like"], main svg[aria-label="Unlike"], main svg[aria-label="Comment"]):not([data-nofyp-hidden] *)',
    );
    if (!stories || !post) return;
    if (stories.contains(post)) return;
    let feed = post;
    while (feed.parentElement && !feed.parentElement.contains(stories)) feed = feed.parentElement;
    if (feed.parentElement) feed.setAttribute("data-nofyp-hidden", "");
  }

  // Posts from accounts you follow have no Follow button. Suggested posts have one
  // plus a "Suggested for you" label; ads say "Sponsored". A post's header can render
  // after the post itself, so an untagged post is re-checked every tick for a few
  // seconds after it first appears, then every 2s (a slow header still gets caught).
  // A tagged post stays tagged. Most ticks only touch posts that just loaded, so the
  // cost tracks new posts, not how far you've scrolled.
  const POST_SETTLE_MS = 5000;
  const SETTLED_RECHECK_MS = 2000;
  const postFirstSeen = new WeakMap();
  let lastSettledCheck = 0;
  const SUGGESTED_HINT = /Follow|Suggested for you|Sponsored/;

  function isSuggested(post) {
    // One string read rules out most posts before walking their elements.
    if (!SUGGESTED_HINT.test(post.textContent)) return false;
    for (const b of post.querySelectorAll('button, [role="button"]')) {
      if (b.textContent.trim() === "Follow") return true;
    }
    for (const e of post.querySelectorAll("span, a, div")) {
      if (e.children.length === 0 && /^(Suggested for you|Sponsored)$/.test(e.textContent.trim())) return true;
    }
    return false;
  }

  function tagSuggestedPosts() {
    if (!on("ig_suggested")) return;
    const now = Date.now();
    const recheckSettled = now - lastSettledCheck >= SETTLED_RECHECK_MS;
    if (recheckSettled) lastSettledCheck = now;
    for (const post of document.querySelectorAll("main article:not([data-nofyp-suggested])")) {
      let seen = postFirstSeen.get(post);
      if (seen === undefined) postFirstSeen.set(post, (seen = now));
      if (now - seen > POST_SETTLE_MS && !recheckSettled) continue;
      if (isSuggested(post)) post.setAttribute("data-nofyp-suggested", "");
    }
  }

  // X remembers the last tab you picked, so switching to Following once usually sticks.
  // The For You tab is then hidden (it has no stable attribute, only its label).
  function forceFollowingTab() {
    if (!(on("x_foryou") && location.pathname === "/home")) return;
    const tabs = [...document.querySelectorAll('[role="tablist"] [role="tab"]')];
    const following = tabs.find((t) => t.textContent.trim() === "Following");
    const forYou = tabs.find((t) => t.textContent.trim() === "For you");
    if (!following || !forYou) return;
    (forYou.closest('[role="presentation"]') || forYou).setAttribute("data-nofyp-hidden", "");
    if (forYou.getAttribute("aria-selected") === "true") following.click();
  }

  chrome.storage.sync.get(NOFYP_DEFAULTS, (stored) => {
    settings = { ...NOFYP_DEFAULTS, ...stored };
    apply();
    setInterval(tick, 250);
  });

  chrome.storage.onChanged.addListener((changes, area) => {
    if (area !== "sync") return;
    for (const [key, { newValue }] of Object.entries(changes)) settings[key] = newValue;
    apply();
  });
})();
