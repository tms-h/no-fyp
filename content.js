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
    if (site === "x") forceFollowingTab();
    if (site === "yt" && on("yt_autoplay")) {
      const toggle = document.querySelector('.ytp-autonav-toggle-button[aria-checked="true"]');
      if (toggle && toggle.offsetParent) toggle.click();
    }
  }

  // ---- Instagram home feed ----
  //
  // One question every Instagram rule asks: "which elements are posts?" Posts
  // are <article>s today (checked live 2026-10-23) but the tag has changed
  // before and classes are obfuscated; every post has exactly one action bar
  // with a Comment button. A post is
  // the largest element around one Comment button that holds no other post's,
  // so it is the feed's own item wrapper, whatever tag it uses.
  const IG_POST_MARK = 'svg[aria-label="Comment"]';

  // Returns { list, posts }: the element the posts sit in, and the posts.
  // Needs two posts on the page to tell a post from the feed around it.
  function igFeed() {
    const scope = document.querySelector("main");
    const marks = scope ? [...scope.querySelectorAll(IG_POST_MARK)] : [];
    if (marks.length < 2) return null;
    const posts = new Set();
    for (const mark of marks) {
      let el = mark;
      while (el.parentElement && el.parentElement !== scope && el.parentElement.querySelectorAll(IG_POST_MARK).length === 1) el = el.parentElement;
      if (el.parentElement === scope) continue;
      posts.add(el);
    }
    const list = posts.values().next().value?.parentElement;
    return list ? { list, posts: [...posts] } : null;
  }

  const leafText = (root, re) =>
    [...root.querySelectorAll("span, a, div, h2, h3")].find(
      (e) => e.children.length === 0 && re.test(e.textContent.trim()),
    );

  // Posts from accounts you follow have no Follow button. Suggested posts have
  // one plus a "Suggested for you" label; ads say "Sponsored".
  const isSuggested = (post) =>
    [...post.querySelectorAll('button, [role="button"]')].some((b) => b.textContent.trim() === "Follow") ||
    !!leafText(post, /^(Suggested for you|Sponsored)$/);

  // Tags only; content.css decides what is hidden from the option attributes on
  // <html>, so toggling an option never needs a rescan.
  //  - data-nofyp-ig-post / -suggested on each post
  //  - data-nofyp-ig-feed on the element holding the posts ("Entire home feed")
  //  - data-nofyp-ig-end on the "You're all caught up" block: everything after
  //    it is suggested posts plus the loader that fetches more of them
  // Hiding posts while the loader stays on screen makes Instagram fetch the
  // next batch forever, so whatever hides the posts also hides what follows.
  function tagInstagramFeed() {
    const feed = igFeed();
    if (!feed) return;
    if (!feed.list.hasAttribute("data-nofyp-ig-feed")) {
      document.querySelectorAll("[data-nofyp-ig-feed]").forEach((e) => e.removeAttribute("data-nofyp-ig-feed"));
      feed.list.setAttribute("data-nofyp-ig-feed", "");
    }
    for (const post of feed.posts) {
      if (!post.hasAttribute("data-nofyp-ig-post")) post.setAttribute("data-nofyp-ig-post", "");
      // Re-checked until it matches: a post's header can render after the post.
      if (!post.hasAttribute("data-nofyp-suggested") && isSuggested(post)) post.setAttribute("data-nofyp-suggested", "");
    }
    if (document.querySelector("main [data-nofyp-ig-end]")) return;
    const caughtUp = leafText(feed.list.parentElement || feed.list, /^You['’]re all caught up$/);
    if (caughtUp) {
      // Climb to the item level of the feed: the highest block with no post in it.
      let end = caughtUp;
      while (end.parentElement && !end.parentElement.querySelector(IG_POST_MARK)) end = end.parentElement;
      if (!end.hasAttribute("data-nofyp-ig-end")) end.setAttribute("data-nofyp-ig-end", "");
    }
  }

  // Tag posts before they are drawn. A poll lets each post render and get
  // measured at full height, then collapses it, so the feed jumps under the
  // reader every time Instagram re-renders a post. A MutationObserver plus one
  // animation frame runs after Instagram's DOM change and before the paint.
  function watchInstagramFeed() {
    let queued = false;
    const run = () => {
      queued = false;
      if (location.pathname === "/") tagInstagramFeed();
    };
    new MutationObserver(() => {
      if (queued) return;
      queued = true;
      requestAnimationFrame(run);
    }).observe(document.documentElement, { childList: true, subtree: true });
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
    if (site === "ig") watchInstagramFeed();
  });

  chrome.storage.onChanged.addListener((changes, area) => {
    if (area !== "sync") return;
    for (const [key, { newValue }] of Object.entries(changes)) settings[key] = newValue;
    apply();
  });
})();
