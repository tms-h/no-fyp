// Shared between the service worker, content script, popup and blocked page.
// Keys are prefixed by site: yt = YouTube, tt = TikTok, rd = Reddit, ig = Instagram.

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
  "discord.com": "dc", // scheduled block only: no feed to hide
};

const NOFYP_BLOCKED_DOMAINS = Object.keys(NOFYP_DOMAINS);
const NOFYP_BLOCKED_PATTERNS = NOFYP_BLOCKED_DOMAINS.map((d) => `*://*.${d}/*`);

// Never blocked, even during the scheduled block. Signing in to any Google
// account passes through accounts.youtube.com to set YouTube's cookies, so
// blocking it broke Google sign-in (Gmail, Drive, ...) during the block.
const NOFYP_NEVER_BLOCKED_DOMAINS = ["accounts.youtube.com"];

const NOFYP_DEFAULTS = {
  enabled: true,

  // The scheduled block: every site above is blocked completely. The key
  // "daytime_block" dates from when it was fixed at 8 AM to 6 PM; it is kept
  // so saved settings carry over. Times are minutes after local midnight;
  // days use Date.getDay(), 0 = Sunday.
  daytime_block: true,
  block_start: 8 * 60,
  block_end: 18 * 60,
  block_days: [0, 1, 2, 3, 4, 5, 6],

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

function nofypIsNeverBlocked(host) {
  const h = (host || "").toLowerCase();
  return NOFYP_NEVER_BLOCKED_DOMAINS.some((d) => h === d || h.endsWith("." + d));
}

// ---- The scheduled block ----

const NOFYP_DAY_MINUTES = 24 * 60;
const NOFYP_DAY_NAMES = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"];

// The schedule from settings, with bad or missing values replaced by defaults.
function nofypSchedule(settings) {
  const minutes = (v, fallback) =>
    Number.isInteger(v) && v >= 0 && v < NOFYP_DAY_MINUTES ? v : fallback;
  const days = Array.isArray(settings.block_days)
    ? settings.block_days.filter((d) => Number.isInteger(d) && d >= 0 && d <= 6)
    : NOFYP_DEFAULTS.block_days;
  return {
    start: minutes(settings.block_start, NOFYP_DEFAULTS.block_start),
    end: minutes(settings.block_end, NOFYP_DEFAULTS.block_end),
    days,
  };
}

// Whether `now` is inside the schedule, ignoring the on/off switches. A window
// that ends at or before its start runs past midnight and belongs to the day
// it starts on: 10 PM to 6 AM on Friday covers Friday night. Start equal to
// end is a full 24 hours.
function nofypInScheduleWindow(settings, now = new Date()) {
  const { start, end, days } = nofypSchedule(settings);
  const m = now.getHours() * 60 + now.getMinutes();
  const today = now.getDay();
  if (start < end) return days.includes(today) && m >= start && m < end;
  const yesterday = (today + 6) % 7;
  return (m >= start && days.includes(today)) || (m < end && days.includes(yesterday));
}

function nofypIsScheduleBlocked(settings, now = new Date()) {
  return Boolean(settings.enabled && settings.daytime_block && nofypInScheduleWindow(settings, now));
}

// The next time after `now` that the schedule turns on or off, or null if it
// never does (no days picked, or a 24-hour window on every day).
function nofypNextScheduleChange(settings, now = new Date()) {
  const { start, end } = nofypSchedule(settings);
  const inside = nofypInScheduleWindow(settings, now);
  const times = [start, end].sort((a, b) => a - b);
  for (let day = 0; day <= 8; day++) {
    for (const m of times) {
      const t = new Date(now.getFullYear(), now.getMonth(), now.getDate() + day, 0, m);
      if (t > now && nofypInScheduleWindow(settings, t) !== inside) return t;
    }
  }
  return null;
}

function nofypFormatClock(minutes) {
  return new Date(2000, 0, 1, 0, minutes).toLocaleTimeString([], { hour: "numeric", minute: "2-digit" });
}

function nofypFormatDays(days) {
  const set = new Set(days);
  if (set.size === 7) return "every day";
  if (set.size === 0) return "on no days";
  if (set.size === 5 && [1, 2, 3, 4, 5].every((d) => set.has(d))) return "on weekdays";
  if (set.size === 2 && set.has(0) && set.has(6)) return "on weekends";
  return "on " + [1, 2, 3, 4, 5, 6, 0].filter((d) => set.has(d)).map((d) => NOFYP_DAY_NAMES[d]).join(", ");
}

// "8:00 AM – 6:00 PM every day", "all day on weekends"
function nofypDescribeSchedule(settings) {
  const { start, end, days } = nofypSchedule(settings);
  const hours = start === end ? "all day" : `${nofypFormatClock(start)} – ${nofypFormatClock(end)}`;
  return `${hours} ${nofypFormatDays(days)}`;
}

// "6:00 PM" today, "tomorrow 6:00 PM", or "Mon 6:00 PM" later on.
function nofypFormatWhen(date, now = new Date()) {
  const clock = nofypFormatClock(date.getHours() * 60 + date.getMinutes());
  const dayStart = (d) => new Date(d.getFullYear(), d.getMonth(), d.getDate()).getTime();
  const days = Math.round((dayStart(date) - dayStart(now)) / 86400000);
  if (days === 0) return clock;
  if (days === 1) return `tomorrow ${clock}`;
  return `${NOFYP_DAY_NAMES[date.getDay()]} ${clock}`;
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
  if (!site || nofypIsNeverBlocked(parsed.hostname)) return null;
  return {
    url: parsed.href,
    site,
    siteName: NOFYP_OPTIONS[site]?.name || parsed.hostname,
  };
}

function nofypFormatRemaining(ms) {
  const totalMinutes = Math.max(0, Math.ceil(ms / 60000));
  if (totalMinutes < 1) return "in less than a minute";
  const hours = Math.floor(totalMinutes / 60);
  const mins = totalMinutes % 60;
  if (hours === 0) return `in ${mins}m`;
  if (mins === 0) return `in ${hours}h`;
  return `in ${hours}h ${mins}m`;
}
