// Shared between the content script and the popup.
// Keys are prefixed by site: yt = YouTube, tt = TikTok, rd = Reddit, ig = Instagram.
const NOFYP_DEFAULTS = {
  enabled: true,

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
};
