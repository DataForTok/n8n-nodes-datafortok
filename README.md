# @datafortok/n8n-nodes-datafortok

An [n8n](https://n8n.io) community node for [DataForTok](https://datafortok.com), the TikTok data API built for AI agents: public data only, no TikTok login, pay per result.

Get **public TikTok profiles** (exact follower, following, like and video counts, bio, avatar) and **public TikTok videos** (plays, likes, comments, shares, saves, caption, author, sound, hashtags, media URLs) as JSON inside your workflows, or let an n8n AI Agent call it as a tool.

**Live today: profile, video, profile videos. Coming soon: comments, search.** [datafortok.com](https://datafortok.com) · [Docs](https://datafortok.com/docs) · [Pricing](https://datafortok.com/pricing)

This node covers profile and video.

[Installation](#installation) · [Credentials](#credentials) · [Operations](#operations) · [Example workflow](#example-workflow) · [Cost](#cost) · [Resources](#resources)

## Installation

Follow n8n's [community nodes installation guide](https://docs.n8n.io/integrations/community-nodes/installation/):

1. In n8n, open **Settings → Community Nodes → Install**.
2. Enter `@datafortok/n8n-nodes-datafortok` and confirm.
3. Search for **DataForTok** in the nodes panel.

## Credentials

1. Create a free account at [datafortok.com/signup](https://datafortok.com/signup). New accounts get **200 free credits (100 lookups)** once the email is confirmed, no card needed.
2. Create an API key at [Dashboard → API keys](https://datafortok.com/dashboard/keys):
   - **Live key** (`sk_live_...`): real data, spends credits.
   - **Sandbox key** (`sk_test_...`): free sample data in the same shape. Use it while you build the workflow.
3. In n8n, create a **DataForTok API** credential and paste the key. n8n tests it against `GET /v1/account`, which costs nothing.

The key is sent as `Authorization: Bearer <key>` to `https://api.datafortok.com`.

## Operations

| Resource | Operation | Input | Output |
|---|---|---|---|
| Profile | Get | Username, @name or profile URL | One item: `username`, `nickname`, `followers`, `following`, `likes`, `videos`, `verified`, `avatarUrl`, `bio`, `id`, `private` |
| Video | Get | Video or photo-post URL, numeric video ID, or short share link (`vm.tiktok.com`, `vt.tiktok.com`, `tiktok.com/t/`) | One item: `id`, `type`, `url`, `description`, `createdAt`, `author`, `stats {plays, likes, comments, shares, saves}`, `durationSeconds`, `coverUrl`, `playUrl`, `music`, `hashtags`, `mentions`, `location`, … |

**Options**

- **Include Job Metadata**: adds a `job` field (`id`, `creditsCharged`, `cacheHit`, `scrapedAt`, `mode`) to each item.
- **Max Wait (Seconds)**: how long to wait for a job in total (default 300). The API holds each request open for up to 60 seconds; after that the node polls the job, which costs nothing.

**How the node behaves**

- **No data from TikTok** (the account or video does not exist or was deleted, or the video is private): the job succeeds and the node outputs one item with `unavailable: { reason, message }` instead of the result. This answer is free.
- **Failed jobs** (TikTok or the network kept failing) are not charged and raise a node error. Turn on **Settings → On Error → Continue** to keep the workflow running; the item then carries `error`.
- **Retries** on `429` (rate limit) and `5xx` reuse the same `Idempotency-Key`, so a retried request never creates or charges a second job.
- **Counts**: profile counts are exact. Video counts are rounded by TikTok once large (1,234,567 plays may show as `1230000`).
- **Media URLs expire**: avatar, cover and image URLs 47 to 48 hours after the scrape, video URLs after 48 hours, the sound's `music.playUrl` after about 6 hours. Download files you need to keep.

**As an AI Agent tool.** The node sets `usableAsTool`, so you can attach it to n8n's **AI Agent** node and let the agent look up a profile or video when a conversation needs it. On self-hosted n8n, community nodes used as tools have needed the environment variable `N8N_COMMUNITY_PACKAGES_ALLOW_TOOL_USAGE=true`; set it if the node does not appear on the agent's tool port.

This node covers TikTok profiles and videos. API docs: [datafortok.com/docs](https://datafortok.com/docs).

## Example workflow

[`examples/viral-check-workflow.json`](examples/viral-check-workflow.json) tracks videos' stats over time:

**Every 6 hours** → **Google Sheets: read video URLs** (a sheet `videos` with a `url` column) → **DataForTok: Video → Get** → **Set: pick stats** → **Google Sheets: append** to a sheet `history` (`checkedAt`, `url`, `author`, `plays`, `likes`, `comments`, `shares`, `saves`, `note`).

Import it with **Workflows → Import from File**, replace `YOUR_SHEET_ID`, and pick your Google Sheets and DataForTok credentials. Chart the `history` sheet to see which videos are taking off. 20 videos checked 4 times a day is 80 results a day, 160 credits.

## Cost

DataForTok charges **2 credits per profile or video**, only when a job succeeds (a failed job costs nothing). At the time of writing (December 2026) that is **$1.00 per 1,000 results** with the $10 Starter pack, down to **$0.60 per 1,000** with the $600 Scale pack. Sandbox keys are free. Current prices: [datafortok.com/pricing](https://datafortok.com/pricing).

The API allows 120 new jobs and 600 reads per minute per account.

## Compatibility

Built on n8n's community node starter (`@n8n/node-cli`, n8n nodes API version 1). The changelog lists the n8n versions each release was tested with.

## Resources

- [DataForTok docs](https://datafortok.com/docs): [profile](https://datafortok.com/docs/tiktok-profile), [video](https://datafortok.com/docs/tiktok-video), [errors](https://datafortok.com/docs/errors), [sandbox keys](https://datafortok.com/docs/sandbox)
- DataForTok also runs a remote MCP server at `https://api.datafortok.com/mcp`: [MCP docs](https://datafortok.com/docs/mcp-server)
- [n8n community nodes documentation](https://docs.n8n.io/integrations/#community-nodes)
- Support: info@datafortok.com or a GitHub issue on this repository

DataForTok is independent and is not affiliated with TikTok, ByteDance or DataForSEO.
