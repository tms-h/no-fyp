# No FYP

A Chrome extension (Manifest V3) that takes the endless feeds out of YouTube,
TikTok, Reddit, Instagram, X, LinkedIn, Twitch, Facebook and Chess.com ranked
games. Search, subscriptions, messages and the pages you open on purpose
still work.

It also blocks all of those sites, plus Discord, completely from 8 AM to 6 PM
local time, every day. You can turn that off in the popup.

<p>
  <img src="docs/youtube-home.png" width="640" alt="YouTube's home page with the feed replaced by a search box and links">
</p>

## What it does

Outside the daytime block, each site gets its own set of switches. They are on
by default unless noted.

- YouTube: the home feed becomes a search box with links to Subscriptions,
  Watch later, Playlists and History. Shorts open as normal videos. It hides
  sidebar recommendations, end screens, Explore and search filler, and turns
  autoplay off. Comments stay unless you hide them.
- TikTok: hides For You, Explore, LIVE and related videos. The Following feed
  stays unless you hide it.
- Reddit: hides the home feed, Popular, All, Explore, related posts and
  trending searches. Subreddits you open directly still work.
- Instagram: home shows stories and a link to posts from people you follow,
  newest first. It hides suggested posts, ads, Reels and Explore. Reels sent
  in messages still open.
- X: hides Trending, Who to follow and Explore. Search still works. A switch,
  off by default, always opens Following instead of For You.
- LinkedIn: the home feed opens your profile instead.
- Twitch: hides the front page and recommended channels. Browse stays unless
  you hide it.
- Facebook: the news feed opens Messages instead. It hides Reels and Watch.
- Chess.com: blocks the pages that start rated games (Play Online, Daily,
  Tournaments). Bots, friend games and puzzles still work.

A hidden feed shows a short page with a search box and links instead.

<p>
  <img src="docs/popup.png" width="320" alt="The popup: a master switch, the daytime block, and per-site switches">
  <img src="docs/blocked-page.png" width="480" alt="The page shown during the daytime block">
</p>

During the daytime block, the service worker adds `declarativeNetRequest`
rules that send every page on those sites to `blocked.html`, and blocks them
in frames. Tabs already open on them are moved there too. At 6 PM the rules
are removed, and the blocked page takes you back to where you were.

Settings are kept in `chrome.storage.sync`. Changes apply at once.

## Install

1. Open `chrome://extensions` and turn on Developer mode.
2. Click Load unpacked and pick this folder.

There is no build step.

## Layout

```
manifest.json    MV3 manifest: permissions, content scripts, popup
settings.js      shared by every part: the sites, the switches and their defaults, the 8 AM to 6 PM window
background.js    service worker: adds and removes the daytime block rules on a timer
content.js       runs on each site: hides feeds, shows the search page, redirects
content.css      the CSS that hides each feed element
popup.html/js/css  the toolbar popup with all switches
blocked.html/js/css  the page shown during the daytime block
icons/           extension icons
docs/            README screenshots
```
