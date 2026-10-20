# No FYP

A Chrome extension that removes For You feeds, recommendations and Shorts, so a site opens on what you came for instead of what it wants you to watch. It works on YouTube, TikTok, Reddit, Instagram, X, LinkedIn, Twitch and Facebook.

A blocked feed page is replaced with a search box and a few links to the parts of the site you chose to use: subscriptions, messages, saved posts and so on. Everything else on the site keeps working.

<img src="docs/overlay-youtube.png" alt="YouTube home replaced by a search box with links to Subscriptions, Watch later, Playlists and History" width="640">

## Install

It isn't on the Chrome Web Store, so you load it from this folder:

1. Download the code: `git clone https://github.com/tms-h/no-fyp.git`, or **Code → Download ZIP** on GitHub, then unzip it.
2. Open `chrome://extensions` in Chrome (or any Chromium browser: Edge, Brave, Arc, Vivaldi).
3. Turn on **Developer mode** (the switch at the top right).
4. Click **Load unpacked** and pick the `no-fyp` folder, the one that contains `manifest.json`.
5. Pin it: click the puzzle-piece icon in the toolbar, then the pin next to **No FYP**.

Open YouTube and the home page now shows a search box. Tabs that were already open need a reload first.

To update later, pull or re-download the folder, then click the reload arrow on the No FYP card in `chrome://extensions`.

## Settings

Click the toolbar icon. The site you're on opens first. Each switch takes effect straight away in every open tab, with no reload. The switch at the top turns everything off at once. Settings are saved with `chrome.storage.sync`, so they follow you to other computers signed in to the same Chrome profile.

<img src="docs/popup.png" alt="Popup with the YouTube, TikTok and Reddit sections open" width="320"> <img src="docs/popup-collapsed.png" alt="Popup with every section collapsed, showing how many items each site blocks" width="320"> <img src="docs/popup-off.png" alt="Popup with the master switch off and the options greyed out" width="320">

## What it hides

Options marked *off* are available but not on by default.

| Site | Hidden by default | Available, off by default |
|---|---|---|
| YouTube | Home feed (replaced by search), Shorts (shelves and tabs; Shorts links open as normal videos), sidebar recommendations, end screen and cards, Explore and Trending, "People also watched" shelves in search. Autoplay is switched off. | Comments |
| TikTok | For You page, Explore, LIVE, related videos on video pages | Following feed |
| Reddit | Home feed (subreddits you open directly still work), Popular / All / Explore, related posts, trending searches, feed links in the side menu | — |
| Instagram | Suggested posts and ads (home keeps stories and posts from people you follow), Reels (Reels sent in DMs still open), Explore | Entire home feed (stories only) |
| X | For You tab (always opens Following), Trending, Who to follow, Explore (search still works) | — |
| LinkedIn | Home feed (messages, jobs and profiles still work) | — |
| Twitch | Front page carousel and recommended streams, recommended channels in the side menu (followed channels stay) | Browse |
| Facebook | News feed (messages, groups and Marketplace still work), Reels and Watch | — |

## Permissions

- **storage**: saves your switches.
- **Access to the eight sites above** (YouTube, TikTok, Reddit, Instagram, X/Twitter, LinkedIn, Twitch, Facebook): the content script that hides things runs only on those sites, and the popup uses it to tell which of them you're on. Chrome shows this as "Read and change your data on …" when you install.

It makes no network requests, collects nothing and has no background script. All the code is in `content.js`, `content.css` and the popup files.

## How it works

- `content.css` hides elements with selectors that apply only while their option is on. Each enabled option becomes an attribute on `<html>`, such as `data-nofyp-yt_shorts`, so a switch flips instantly without a reload.
- `content.js` decides which pages are feeds and covers them with the search overlay. It also handles what CSS can't: redirecting Shorts to the normal player, pausing videos that autoplay behind the overlay, switching X to Following, turning off YouTube autoplay and tagging suggested Instagram posts.
- `settings.js` holds the default for every option, and the popup builds itself from the same list.

## Known limits

- Sites change their markup often. When something reappears, a selector in `content.css` or `content.js` needs updating; issues and PRs are welcome.
- **X:** the For You tab is found by its English label, so with X set to another language it isn't hidden. [check]
- **Instagram:** suggested posts are found inside `<article>` elements. Instagram may have moved posts out of `<article>` (see the comment in `hideInstagramFeed`); if so, suggested posts show again until the selector is updated. [check]
- It only runs on the `www.` hosts (plus `m.youtube.com` and `old.reddit.com`), not on mobile web versions of the other sites.
