// Shared between the service worker, content script, popup and blocked page.
// Keys are prefixed by site: yt = YouTube, tt = TikTok, rd = Reddit, ig = Instagram.
const NOFYP_DAYTIME_START = 8; // 8:00 AM local time
const NOFYP_DAYTIME_END = 18;  // 6:00 PM local time

const NOFYP_DOMAINS = {
  "youtube.com": "yt",
  "youtu.be": "yt",
  "tiktok.com": "tt",
  "reddit.com": "rd",
  "instagram.com": "ig",
  "x.com": "x",
  "twitter.com": "x",
  "linkedin.com": "li",
  "twitch.tv": "tw",
  "facebook.com": "fb",
  "chess.com": "cc",
  "discord.com": "dc", // daytime block only: no feed to hide
};

const NOFYP_BLOCKED_DOMAINS = Object.keys(NOFYP_DOMAINS);
const NOFYP_BLOCKED_PATTERNS = NOFYP_BLOCKED_DOMAINS.map((d) => `*://*.${d}/*`);

const NOFYP_DEFAULTS = {
  enabled: true,
  daytime_block: true,

  yt_home: true,
  yt_shorts: true,
  yt_related: true,
  yt_endscreen: true,
  yt_autoplay: true,
  yt_explore: true,
  yt_search_junk: true,
  yt_comments: false,

  tt_fyp: true,
  tt_explore: true,
  tt_live: true,
  tt_following: false,
  tt_related: true,

  rd_home: true,
  rd_popular: true,
  rd_related: true,
  rd_trending: true,
  rd_nav: true,

  ig_suggested: true,
  ig_feed_all: false,
  ig_reels: true,
  ig_explore: true,

  x_foryou: false,
  x_trends: true,
  x_suggestions: true,
  x_explore: true,

  li_feed: true,

  tw_home: true,
  tw_browse: false,
  tw_recommended: true,

  fb_feed: true,
  fb_reels: true,

  cc_ranked: true,
};

const NOFYP_OPTIONS = {
  yt: {
    name: "YouTube",
    items: [
      ["yt_home", "Home feed", "Replaces the homepage with a search box"],
      ["yt_shorts", "Shorts", "Hides shelves and tabs, opens Shorts as normal videos"],
      ["yt_related", "Sidebar recommendations", "The “up next” list beside videos"],
      ["yt_endscreen", "End screen & cards", "Video grid at the end and pop-up cards"],
      ["yt_autoplay", "Autoplay", "Turns autoplay off automatically"],
      ["yt_explore", "Explore & Trending", "Explore section in the side menu"],
      ["yt_search_junk", "Search filler", "“People also watched” shelves in search"],
      ["yt_comments", "Comments", ""],
    ],
  },
  tt: {
    name: "TikTok",
    items: [
      ["tt_fyp", "For You page", "Blocks the main feed"],
      ["tt_explore", "Explore", ""],
      ["tt_live", "LIVE", ""],
      ["tt_following", "Following feed", ""],
      ["tt_related", "Related videos", "Suggestions on video pages"],
    ],
  },
  rd: {
    name: "Reddit",
    items: [
      ["rd_home", "Home feed", "Subreddits you visit directly still work"],
      ["rd_popular", "Popular, All & Explore", ""],
      ["rd_related", "Related posts", "“More posts you may like” etc."],
      ["rd_trending", "Trending searches", ""],
      ["rd_nav", "Feed links in side menu", "Hides Home / Popular / Explore / All"],
    ],
  },
  ig: {
    name: "Instagram",
    items: [
      ["ig_suggested", "Suggested posts & ads", "Home keeps stories, plus a link to posts from people you follow, newest first"],
      ["ig_feed_all", "Entire home feed", "Stories only, no posts at all"],
      ["ig_reels", "Reels", "Reels sent in DMs still open"],
      ["ig_explore", "Explore", ""],
    ],
  },
  x: {
    name: "X",
    items: [
      ["x_foryou", "For You tab", "Always opens Following instead"],
      ["x_trends", "Trending", "“What’s happening” in the sidebar"],
      ["x_suggestions", "Who to follow", ""],
      ["x_explore", "Explore", "Search still works"],
    ],
  },
  li: {
    name: "LinkedIn",
    items: [
      ["li_feed", "Home feed", "Opens your profile instead"],
    ],
  },
  tw: {
    name: "Twitch",
    items: [
      ["tw_home", "Front page", "The autoplaying carousel and recommended streams"],
      ["tw_recommended", "Recommended channels", "In the side menu, followed channels stay"],
      ["tw_browse", "Browse", ""],
    ],
  },
  fb: {
    name: "Facebook",
    items: [
      ["fb_feed", "News feed", "Opens Messages instead"],
      ["fb_reels", "Reels & Watch", ""],
    ],
  },
  cc: {
    name: "Chess.com",
    items: [
      ["cc_ranked", "Ranked games", "Blocks Play Online, Daily and Tournaments; bots, friends and puzzles still work"],
    ],
  },
  dc: { name: "Discord", items: [] },
};

function nofypSiteOfHost(host) {
  if (!host) return null;
  const h = host.toLowerCase();
  for (const [domain, id] of Object.entries(NOFYP_DOMAINS)) {
    if (h === domain || h.endsWith("." + domain)) return id;
  }
  return null;
}

function nofypSiteOfUrl(url) {
  try {
    return nofypSiteOfHost(new URL(url).hostname);
  } catch {
    return null;
  }
}

function nofypIsDaytimeWindow(now = new Date()) {
  const h = now.getHours();
  return h >= NOFYP_DAYTIME_START && h < NOFYP_DAYTIME_END;
}

function nofypIsDaytimeBlocked(settings, now = new Date()) {
  return Boolean(settings.enabled && settings.daytime_block && nofypIsDaytimeWindow(now));
}

function nofypNextBoundary(now = new Date()) {
  const h = now.getHours();
  const target = new Date(now);
  target.setMinutes(0, 0, 0);
  if (h < NOFYP_DAYTIME_START) {
    target.setHours(NOFYP_DAYTIME_START);
  } else if (h < NOFYP_DAYTIME_END) {
    target.setHours(NOFYP_DAYTIME_END);
  } else {
    target.setDate(target.getDate() + 1);
    target.setHours(NOFYP_DAYTIME_START);
  }
  return target;
}

function nofypBlockedPageUrl(originalUrl) {
  const base = chrome.runtime.getURL("blocked.html");
  return originalUrl ? `${base}#${originalUrl}` : base;
}

function nofypParseBlockedTarget(hash) {
  const raw = (hash || "").replace(/^#/, "");
  if (!raw) return null;
  let parsed;
  try {
    parsed = new URL(raw);
  } catch {
    return null;
  }
  if (parsed.protocol !== "http:" && parsed.protocol !== "https:") return null;
  const site = nofypSiteOfHost(parsed.hostname);
  if (!site) return null;
  return {
    url: parsed.href,
    site,
    siteName: NOFYP_OPTIONS[site]?.name || parsed.hostname,
  };
}

function nofypFormatRemaining(ms) {
  const totalMinutes = Math.max(0, Math.ceil(ms / 60000));
  if (totalMinutes < 1) return "less than a minute";
  const hours = Math.floor(totalMinutes / 60);
  const mins = totalMinutes % 60;
  if (hours === 0) return `in ${mins}m`;
  if (mins === 0) return `in ${hours}h`;
  return `in ${hours}h ${mins}m`;
}
