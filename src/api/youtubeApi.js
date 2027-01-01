// Cole até 10 chaves da YouTube Data API v3 abaixo.
// O sistema faz rotação automática caso uma chave atinja o limite diário (quotaExceeded).
export const API_KEYS = [
 "AIzaSyBjwGOZdt0LRJM8VmvkTUyJ9_ML6aYpXPQ", // Chave 1
  "AIzaSyCjKMSVD6vmTlKEcXPFhKF3rR9YMfTdb48", // Chave 2
  "AIzaSyAkpSUobS1_L2FztkyQ_2YM1kHobjv09CQ", // Chave 3
  "AIzaSyBJimK4ShJxgF_MXm0T5i2qEwy-P7WhjPI", // Chave 4
  "AIzaSyDmVsYXpaH9IvrzzmkGwleZD9SFIwQKzZ0", // Chave 5
  "AIzaSyA6iPUXRwUb4vzC-nCpLYroWFC2jHkVElA", // Chave 6
  "AIzaSyCzUhNE09z7S6fAOfzyp1wG9RBb-Xs4hXU", // Chave 7
  "AIzaSyCQn44SVpCDhIPYCcp9taUcXi_15pOEl8Y", // Chave 8
  "AIzaSyDAs6T312GBSnbikTMvJ2439Qm547j5jjs", // Chave 9
  "AIzaSyDNBQsVh1Btc59FJ2OvgEWBeYocRTCWDI4", // Chave 10
  "AIzaSyAN0gB72ujHn9JQEgDzg5KJ1EmeapxYgM4", // Chave 11
  "AIzaSyBmvYzWt2NIbygjftD7Go1GYTBIErIXLZg", // Chave 12
  "AIzaSyBb8gP769YmE0H1oDs1toEyfAoGAY0Vxh0", // Chave 13
   "AIzaSyCUrCWVnJeYU02P6oLcVSmkAuE-hRu3ZnU", // Chave 14
   "AIzaSyBugI7tr7CT059kD1ujVKvcWw46PCGy2_w", // Chave 15
   "AIzaSyA76TjdWx_g4wy7fBiajHYQZccsJ54HwLI", // Chave 16
    "AIzaSyB8TtgZ6S9Pjwh2Nn3DjthvoETYmz3GxrU", // Chave 17
];

const MAX_KEYS = 10;
let currentKeyIndex = 0;

export function getApiKeysStatus() {
  const configured = API_KEYS.filter((k) => k && k.trim().length > 0);
  return {
    totalConfigured: Math.min(configured.length, MAX_KEYS),
    maxKeys: MAX_KEYS,
  };
}

function getValidKeys() {
  return API_KEYS.filter((k) => k && k.trim().length > 0).slice(0, MAX_KEYS);
}

async function fetchWithRotation(urlBuilder) {
  const keys = getValidKeys();
  if (keys.length === 0) {
    throw new Error("NO_API_KEY");
  }

  let lastError = null;
  for (let attempt = 0; attempt < keys.length; attempt++) {
    const keyIndex = (currentKeyIndex + attempt) % keys.length;
    const key = keys[keyIndex];
    const url = urlBuilder(key);

    try {
      const res = await fetch(url);
      const data = await res.json();

      if (!res.ok || data.error) {
        const reason = data?.error?.errors?.[0]?.reason || "";
        if (
          reason === "quotaExceeded" ||
          reason === "dailyLimitExceeded" ||
          reason === "keyInvalid" ||
          res.status === 403
        ) {
          lastError = new Error(data?.error?.message || "Erro na chave da API");
          continue;
        }
        throw new Error(data?.error?.message || "Erro ao consultar a API do YouTube");
      }

      currentKeyIndex = keyIndex;
      return data;
    } catch (err) {
      lastError = err;
    }
  }

  throw lastError || new Error("Todas as chaves da API falharam.");
}

function parseISODuration(duration, liveBroadcastContent) {
  if (liveBroadcastContent === "live" || duration === "P0D") return "AO VIVO";
  if (!duration) return "";
  const match = duration.match(/PT(?:(\d+)H)?(?:(\d+)M)?(?:(\d+)S)?/);
  if (!match) return "";
  const hours = parseInt(match[1] || "0", 10);
  const minutes = parseInt(match[2] || "0", 10);
  const seconds = parseInt(match[3] || "0", 10);
  const secStr = seconds.toString().padStart(2, "0");
  if (hours > 0) {
    return `${hours}:${minutes.toString().padStart(2, "0")}:${secStr}`;
  }
  return `${minutes}:${secStr}`;
}

function mapVideoItem(item) {
  const isLive =
    item.snippet?.liveBroadcastContent === "live" ||
    Boolean(item.liveStreamingDetails?.concurrentViewers) ||
    item.contentDetails?.duration === "P0D";

  return {
    id: item.id,
    title: item.snippet?.title || "",
    channelTitle: item.snippet?.channelTitle || "",
    viewCount: isLive
      ? item.liveStreamingDetails?.concurrentViewers ||
        item.statistics?.viewCount ||
        "0"
      : item.statistics?.viewCount || "0",
    likeCount: item.statistics?.likeCount || "0",
    publishedAt: item.snippet?.publishedAt || "",
    duration: parseISODuration(
      item.contentDetails?.duration,
      isLive ? "live" : item.snippet?.liveBroadcastContent
    ),
    isLive,
    thumbnail:
      item.snippet?.thumbnails?.maxres?.url ||
      item.snippet?.thumbnails?.high?.url ||
      item.snippet?.thumbnails?.medium?.url ||
      `https://i.ytimg.com/vi/${item.id}/hqdefault.jpg`,
    description: item.snippet?.description || "",
  };
}

export async function getPopularVideos(maxResults = 24) {
  const data = await fetchWithRotation(
    (key) =>
      `https://www.googleapis.com/youtube/v3/videos?part=snippet,contentDetails,statistics,liveStreamingDetails&chart=mostPopular&regionCode=BR&maxResults=${maxResults}&key=${key}`
  );

  return (data.items || []).map(mapVideoItem);
}

// Busca EXCLUSIVAMENTE lives ao vivo acontecendo agora no Brasil
export async function getLiveVideos(query = "", maxResults = 24) {
  const qParam = query.trim()
    ? `&q=${encodeURIComponent(query.trim())}`
    : "&q=ao%20vivo%20brasil";

  const searchData = await fetchWithRotation(
    (key) =>
      `https://www.googleapis.com/youtube/v3/search?part=snippet&type=video&eventType=live&regionCode=BR&relevanceLanguage=pt&maxResults=${maxResults}${qParam}&key=${key}`
  );

  const ids = (searchData.items || [])
    .map((item) => item.id?.videoId)
    .filter(Boolean);

  if (ids.length === 0) return [];

  const detailsData = await fetchWithRotation(
    (key) =>
      `https://www.googleapis.com/youtube/v3/videos?part=snippet,contentDetails,statistics,liveStreamingDetails&id=${ids.join(
        ","
      )}&key=${key}`
  );

  return (detailsData.items || []).map((item) => ({
    ...mapVideoItem(item),
    isLive: true,
    duration: "AO VIVO",
  }));
}

export async function searchVideos(query, maxResults = 24) {
  const searchData = await fetchWithRotation(
    (key) =>
      `https://www.googleapis.com/youtube/v3/search?part=snippet&type=video&regionCode=BR&relevanceLanguage=pt&maxResults=${maxResults}&q=${encodeURIComponent(
        query
      )}&key=${key}`
  );

  const ids = (searchData.items || [])
    .map((item) => item.id?.videoId)
    .filter(Boolean);

  if (ids.length === 0) return [];

  const detailsData = await fetchWithRotation(
    (key) =>
      `https://www.googleapis.com/youtube/v3/videos?part=snippet,contentDetails,statistics,liveStreamingDetails&id=${ids.join(
        ","
      )}&key=${key}`
  );

  return (detailsData.items || []).map(mapVideoItem);
}

export async function getVideoComments(videoId, maxResults = 20) {
  const data = await fetchWithRotation(
    (key) =>
      `https://www.googleapis.com/youtube/v3/commentThreads?part=snippet&videoId=${encodeURIComponent(
        videoId
      )}&order=relevance&maxResults=${maxResults}&textFormat=plainText&key=${key}`
  );

  return (data.items || []).map((item) => {
    const top = item.snippet?.topLevelComment?.snippet || {};
    return {
      id: item.id,
      authorDisplayName: top.authorDisplayName || "@usuario",
      authorProfileImageUrl: top.authorProfileImageUrl || "",
      textDisplay: top.textDisplay || "",
      likeCount: top.likeCount || 0,
      publishedAt: top.publishedAt || "",
      replyCount: item.snippet?.totalReplyCount || 0,
    };
  });
}

export function formatViews(count, isLive = false) {
  const num = Number(count || 0);
  if (isLive) {
    if (num >= 1_000_000) {
      return `${(num / 1_000_000).toFixed(1).replace(".", ",")} mi assistindo`;
    }
    if (num >= 1_000) {
      return `${Math.floor(num / 1_000)} mil assistindo`;
    }
    return `${num} assistindo agora`;
  }
  if (num >= 1_000_000_000) {
    return `${(num / 1_000_000_000).toFixed(1).replace(".", ",")} bi de visualizações`;
  }
  if (num >= 1_000_000) {
    return `${(num / 1_000_000).toFixed(1).replace(".", ",")} mi de visualizações`;
  }
  if (num >= 1_000) {
    return `${Math.floor(num / 1_000)} mil visualizações`;
  }
  return `${num} visualizações`;
}

export function formatTimeAgo(dateString) {
  if (!dateString) return "";
  const now = new Date();
  const date = new Date(dateString);
  const diffSec = Math.floor((now - date) / 1000);

  if (diffSec < 60) return "agora mesmo";
  const diffMin = Math.floor(diffSec / 60);
  if (diffMin < 60) return `há ${diffMin} min`;
  const diffHours = Math.floor(diffMin / 60);
  if (diffHours < 24) return `há ${diffHours} ${diffHours === 1 ? "hora" : "horas"}`;
  const diffDays = Math.floor(diffHours / 24);
  if (diffDays < 30) return `há ${diffDays} ${diffDays === 1 ? "dia" : "dias"}`;
  const diffMonths = Math.floor(diffDays / 30);
  if (diffMonths < 12) return `há ${diffMonths} ${diffMonths === 1 ? "mês" : "meses"}`;
  const diffYears = Math.floor(diffMonths / 12);
  return `há ${diffYears} ${diffYears === 1 ? "ano" : "anos"}`;
}
