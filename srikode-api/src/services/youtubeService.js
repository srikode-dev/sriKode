import { YOUTUBE_API_KEY, YOUTUBE_CHANNEL_ID } from "../config/envConfig.js";
import logger from "../config/logger.js";
import Video from "../models/Video.js";
import SiteConfig from "../models/SiteConfig.js";

/**
 * Save the channel's subscriber count so the site can show it without anyone typing it in.
 * Returns the number, or null if YouTube hides it or the call fails (the video sync carries on either way).
 */
export const syncChannelStats = async () => {
  try {
    const url = `https://www.googleapis.com/youtube/v3/channels?part=statistics&id=${YOUTUBE_CHANNEL_ID}&key=${YOUTUBE_API_KEY}`;
    const data = await (await fetch(url, { signal: AbortSignal.timeout(8000) })).json();
    const stats = data.items?.[0]?.statistics;
    if (!stats || stats.hiddenSubscriberCount) return null;
    const subscribers = Number(stats.subscriberCount);
    if (!Number.isFinite(subscribers)) return null;
    await SiteConfig.updateOne(
      { key: "default" },
      { $set: { "youtubeStats.subscribers": subscribers, "youtubeStats.syncedAt": new Date() } },
      { upsert: true }
    );
    return subscribers;
  } catch (error) {
    logger.warn(`Couldn't read the channel's subscriber count: ${error.message}`);
    return null;
  }
};

// Helper to convert YouTube ISO 8601 duration (e.g., PT15M33S) into standard mm:ss format
const formatDuration = (isoDuration) => {
  const match = isoDuration.match(/PT(?:(\d+)H)?(?:(\d+)M)?(?:(\d+)S)?/);
  if (!match) return "0:00";
  
  const hours = match[1] ? parseInt(match[1]) : 0;
  const minutes = match[2] ? parseInt(match[2]) : 0;
  const seconds = match[3] ? parseInt(match[3]) : 0;

  const pad = (num) => num.toString().padStart(2, "0");

  if (hours > 0) {
    return `${hours}:${pad(minutes)}:${pad(seconds)}`;
  }
  return `${minutes}:${pad(seconds)}`;
};

// Length of a video in seconds, from YouTube's ISO 8601 duration (PT1M5S -> 65)
const durationSeconds = (isoDuration = "") => {
  const m = String(isoDuration).match(/PT(?:(\d+)H)?(?:(\d+)M)?(?:(\d+)S)?/);
  if (!m) return 0;
  return (parseInt(m[1] || 0) * 3600) + (parseInt(m[2] || 0) * 60) + parseInt(m[3] || 0);
};

/**
 * Is this upload a YouTube Short? The API has no flag for it, so: a Short is a tall
 * (portrait) video of 3 minutes or less. The shape comes from the player size YouTube reports.
 * If the size is missing, ask youtube.com/shorts/<id> (Shorts open there, other videos are
 * redirected), and as a last resort look for "#shorts" in the title or description.
 */
const detectShort = async (youtubeId, seconds, text, player) => {
  if (!seconds || seconds > 180) return false;
  const w = Number(player?.embedWidth), h = Number(player?.embedHeight);
  if (w > 0 && h > 0) return h > w;
  try {
    const res = await fetch(`https://www.youtube.com/shorts/${youtubeId}`, { method: "HEAD", redirect: "manual", signal: AbortSignal.timeout(4000) });
    if (res.status === 200) return true;
    if (res.status >= 300 && res.status < 400) return false;
  } catch {
    // network trouble: use the fallback below
  }
  return /#shorts?\b/i.test(text);
};

// Helper to format YouTube view counts into readable strings (e.g., 25000 -> "25K")
const formatViews = (viewsNum) => {
  if (!viewsNum) return "0";
  const views = parseInt(viewsNum);
  if (views >= 1000000) {
    return `${(views / 1000000).toFixed(1)}M`;
  }
  if (views >= 1000) {
    return `${(views / 1000).toFixed(0)}K`;
  }
  return views.toString();
};

/**
 * Synchronize database with the latest public videos from YouTube channel.
 * Fetches up to 50 latest uploads and caches them in MongoDB.
 */
export const syncYouTubeVideos = async () => {
  try {
    if (!YOUTUBE_API_KEY || !YOUTUBE_CHANNEL_ID) {
      logger.warn("YouTube integration is not configured. Sync skipped.");
      return { success: false, message: "YouTube API keys are not set in environment." };
    }

    // Standard YouTube channel uploads playlist ID is channel ID with the second char replaced with 'U'
    // E.g., UCxxxxxxxxx -> UUxxxxxxxxx
    const uploadsPlaylistId = YOUTUBE_CHANNEL_ID.replace(/^HC/, "UU").replace(/^UC/, "UU");

    logger.info(`🔄 Syncing YouTube uploads. Playlist: ${uploadsPlaylistId}`);
    const subscribers = await syncChannelStats();

    // Step 1: Fetch playlist items (latest uploads)
    const playlistUrl = `https://www.googleapis.com/youtube/v3/playlistItems?part=snippet,contentDetails&playlistId=${uploadsPlaylistId}&maxResults=50&key=${YOUTUBE_API_KEY}`;
    
    const playlistResponse = await fetch(playlistUrl);
    const playlistData = await playlistResponse.json();

    if (playlistData.error) {
      logger.error(`YouTube API PlaylistItems Error: ${JSON.stringify(playlistData.error)}`);
      return { success: false, message: playlistData.error.message };
    }

    const items = playlistData.items || [];
    if (items.length === 0) {
      return { success: true, count: 0, subscribers, message: "No videos found in uploads playlist." };
    }

    // Step 2: Extract video IDs to query details (duration and views)
    const videoIds = items.map(item => item.contentDetails.videoId).join(",");

    const videosDetailsUrl = `https://www.googleapis.com/youtube/v3/videos?part=contentDetails,statistics,snippet,player&maxWidth=1080&id=${videoIds}&key=${YOUTUBE_API_KEY}`;
    
    const detailsResponse = await fetch(videosDetailsUrl);
    const detailsData = await detailsResponse.json();

    if (detailsData.error) {
      logger.error(`YouTube API Videos Details Error: ${JSON.stringify(detailsData.error)}`);
      return { success: false, message: detailsData.error.message };
    }

    const detailsList = detailsData.items || [];

    // Step 3: find which uploads are Shorts (checked side by side, so a sync stays quick)
    const shortFlags = new Map(await Promise.all(detailsList.map(async (item) => [
      item.id,
      await detectShort(item.id, durationSeconds(item.contentDetails?.duration), `${item.snippet?.title || ""} ${item.snippet?.description || ""}`, item.player),
    ])));

    // Step 4: Write or update entries in database cache
    let upsertCount = 0;
    const now = new Date();

    for (const item of detailsList) {
      const youtubeId = item.id;
      const title = item.snippet.title;
      const description = item.snippet.description || "";
      const publishedAt = new Date(item.snippet.publishedAt);
      
      // Select best quality thumbnail available
      const thumbnails = item.snippet.thumbnails;
      const thumbnail = (thumbnails.maxres || thumbnails.standard || thumbnails.high || thumbnails.medium || thumbnails.default)?.url;

      const durationRaw = item.contentDetails.duration;
      const duration = formatDuration(durationRaw);
      const isShort = shortFlags.get(youtubeId) === true;

      const viewsRaw = item.statistics.viewCount;
      const viewCount = formatViews(viewsRaw);

      // Perform upsert (Insert if new, update fields if existing - preserving admin controls like isHidden)
      await Video.findOneAndUpdate(
        { youtubeId },
        {
          $set: {
            title,
            description,
            thumbnail,
            duration,
            viewCount,
            publishedAt,
            isShort,
            syncedAt: now
          }
        },
        { upsert: true, new: true }
      );
      upsertCount++;
    }

    logger.info(`✅ Successfully synced ${upsertCount} YouTube videos to MongoDB cache.`);
    return { success: true, count: upsertCount, subscribers };
  } catch (error) {
    logger.error(`syncYouTubeVideos service error: ${error.message}`);
    return { success: false, message: error.message };
  }
};
