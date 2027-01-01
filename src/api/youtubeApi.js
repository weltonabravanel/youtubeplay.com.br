// src/api/youtubeApi.js
// Integração completa com YouTube Data API v3 + busca automática da FOTO DE PERFIL de cada canal

const API_KEYS = [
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
].filter(Boolean);

let currentKeyIndex = 0;
const BASE_URL = "https://www.googleapis.com/youtube/v3";

// Cache em memória para não gastar cota buscando o mesmo canal várias vezes
const channelAvatarCache = new Map();

export function getApiKeysStatus() {
  return {
    totalConfigured: API_KEYS.length,
    maxKeys: 10,
    activeIndex: API_KEYS.length > 0 ? currentKeyIndex + 1 : 0,
  };
}

async function fetchWithKeyRotation(pathAndParams) {
  if (API_KEYS.length === 0) {
    throw new Error("NO_API_KEY");
  }

  let lastError = null;
  for (let attempt = 0; attempt < API_KEYS.length; attempt++) {
    const key = API_KEYS[currentKeyIndex];
    const separator = pathAndParams.includes("?") ? "&" : "?";
    const url = `${BASE_URL}${pathAndParams}${separator}key=${encodeURIComponent(key)}`;

    try {
      const res = await fetch(url);
      if (res.ok) {
        return await res.json();
      }
      const errData = await res.json().catch(() => ({}));
      const msg = errData?.error?.message || `HTTP ${res.status}`;
      lastError = new Error(msg);
      // Rotaciona para a próxima chave em caso de limite de cota ou erro de chave
      currentKeyIndex = (currentKeyIndex + 1) % API_KEYS.length;
    } catch (err) {
      lastError = err;
      currentKeyIndex = (currentKeyIndex + 1) % API_KEYS.length;
    }
  }

  throw lastError || new Error("Todas as chaves da API falharam.");
}

// Busca as fotos de perfil reais dos canais (endpoint channels?part=snippet)
async function getChannelAvatars(channelIds = []) {
  const uniqueIds = [...new Set(channelIds.filter(Boolean))];
  const missingIds = uniqueIds.filter((id) => !channelAvatarCache.has(id));

  for (let i = 0; i < missingIds.length; i += 50) {
    const batch = missingIds.slice(i, i + 50);
    if (batch.length === 0) continue;

    try {
      const data = await fetchWithKeyRotation(
        `/channels?part=snippet&id=${encodeURIComponent(batch.join(","))}`
      );
      (data.items || []).forEach((ch) => {
        const avatar =
          ch?.snippet?.thumbnails?.medium?.url ||
          ch?.snippet?.thumbnails?.default?.url ||
          ch?.snippet?.thumbnails?.high?.url ||
          "";
        if (ch?.id && avatar) {
          channelAvatarCache.set(ch.id, avatar);
        }
      });
    } catch (e) {
      console.warn("Não foi possível carregar avatares de canal:", e);
    }
  }

  return channelAvatarCache;
}

function parseISODuration(iso) {
  if (!iso) return "";
  const match = iso.match(/PT(?:(\d+)H)?(?:(\d+)M)?(?:(\d+)S)?/);
  if (!match) return "";
  const h = parseInt(match[1] || "0", 10);
  const m = parseInt(match[2] || "0", 10);
  const s = parseInt(match[3] || "0", 10);
  const ss = String(s).padStart(2, "0");
  if (h > 0) return `${h}:${String(m).padStart(2, "0")}:${ss}`;
  return `${m}:${ss}`;
}

async function enrichVideosWithChannelAvatars(videos) {
  const ids = videos.map((v) => v.channelId).filter(Boolean);
  if (ids.length === 0) return videos;

  const cache = await getChannelAvatars(ids);
  return videos.map((v) => ({
    ...v,
    channelThumbnail: cache.get(v.channelId) || v.channelThumbnail || "",
  }));
}

export async function getPopularVideos(maxResults = 24) {
  const data = await fetchWithKeyRotation(
    `/videos?part=snippet,contentDetails,statistics&chart=mostPopular&regionCode=BR&maxResults=${maxResults}`
  );

  const items = (data.items || []).map((item) => {
    const isLive = item.snippet?.liveBroadcastContent === "live";
    return {
      id: item.id,
      title: item.snippet?.title || "",
      channelTitle: item.snippet?.channelTitle || "",
      channelId: item.snippet?.channelId || "",
      channelThumbnail: "",
      verified: true,
      isLive,
      viewCount: item.statistics?.viewCount || "0",
      likeCount: item.statistics?.likeCount || "0",
      publishedAt: item.snippet?.publishedAt || "",
      duration: isLive ? "AO VIVO" : parseISODuration(item.contentDetails?.duration),
      thumbnail:
        item.snippet?.thumbnails?.high?.url ||
        item.snippet?.thumbnails?.medium?.url ||
        `https://i.ytimg.com/vi/${item.id}/hqdefault.jpg`,
      description: item.snippet?.description || "",
    };
  });

  return await enrichVideosWithChannelAvatars(items);
}

export async function getLiveVideos(query = "", maxResults = 24) {
  const qParam = query ? `&q=${encodeURIComponent(query)}` : "&q=ao+vivo+brasil";
  const searchData = await fetchWithKeyRotation(
    `/search?part=snippet&type=video&eventType=live&regionCode=BR&maxResults=${maxResults}${qParam}`
  );

  const videoIds = (searchData.items || [])
    .map((item) => item.id?.videoId)
    .filter(Boolean);

  if (videoIds.length === 0) return [];

  const detailsData = await fetchWithKeyRotation(
    `/videos?part=snippet,statistics,liveStreamingDetails&id=${encodeURIComponent(
      videoIds.join(",")
    )}`
  );

  const items = (detailsData.items || []).map((item) => ({
    id: item.id,
    title: item.snippet?.title || "",
    channelTitle: item.snippet?.channelTitle || "",
    channelId: item.snippet?.channelId || "",
    channelThumbnail: "",
    verified: true,
    isLive: true,
    viewCount:
      item.liveStreamingDetails?.concurrentViewers ||
      item.statistics?.viewCount ||
      "0",
    likeCount: item.statistics?.likeCount || "0",
    publishedAt: item.snippet?.publishedAt || "",
    duration: "AO VIVO",
    thumbnail:
      item.snippet?.thumbnails?.high?.url ||
      item.snippet?.thumbnails?.medium?.url ||
      `https://i.ytimg.com/vi/${item.id}/hqdefault.jpg`,
    description: item.snippet?.description || "",
  }));

  return await enrichVideosWithChannelAvatars(items);
}

export async function searchVideos(query, maxResults = 24) {
  const searchData = await fetchWithKeyRotation(
    `/search?part=snippet&type=video&regionCode=BR&maxResults=${maxResults}&q=${encodeURIComponent(
      query
    )}`
  );

  const videoIds = (searchData.items || [])
    .map((item) => item.id?.videoId)
    .filter(Boolean);

  if (videoIds.length === 0) return [];

  const detailsData = await fetchWithKeyRotation(
    `/videos?part=snippet,contentDetails,statistics&id=${encodeURIComponent(
      videoIds.join(",")
    )}`
  );

  const items = (detailsData.items || []).map((item) => {
    const isLive = item.snippet?.liveBroadcastContent === "live";
    return {
      id: item.id,
      title: item.snippet?.title || "",
      channelTitle: item.snippet?.channelTitle || "",
      channelId: item.snippet?.channelId || "",
      channelThumbnail: "",
      verified: false,
      isLive,
      viewCount: item.statistics?.viewCount || "0",
      likeCount: item.statistics?.likeCount || "0",
      publishedAt: item.snippet?.publishedAt || "",
      duration: isLive ? "AO VIVO" : parseISODuration(item.contentDetails?.duration),
      thumbnail:
        item.snippet?.thumbnails?.high?.url ||
        item.snippet?.thumbnails?.medium?.url ||
        `https://i.ytimg.com/vi/${item.id}/hqdefault.jpg`,
      description: item.snippet?.description || "",
    };
  });

  return await enrichVideosWithChannelAvatars(items);
}

export async function getVideoComments(videoId, maxResults = 20) {
  const data = await fetchWithKeyRotation(
    `/commentThreads?part=snippet&videoId=${encodeURIComponent(
      videoId
    )}&maxResults=${maxResults}&order=relevance`
  );

  return (data.items || []).map((item) => {
    const top = item.snippet?.topLevelComment?.snippet || {};
    return {
      id: item.id,
      authorDisplayName: top.authorDisplayName || "@usuario",
      authorProfileImageUrl: top.authorProfileImageUrl || "",
      textDisplay: top.textOriginal || top.textDisplay || "",
      likeCount: top.likeCount || 0,
      publishedAt: top.publishedAt || "",
      replyCount: item.snippet?.totalReplyCount || 0,
    };
  });
}

export function formatViews(count, isLive = false) {
  const num = Number(count || 0);
  if (isNaN(num)) return isLive ? "Ao vivo" : "0 visualizações";

  let formatted = String(num);
  if (num >= 1_000_000_000) {
    formatted = (num / 1_000_000_000).toFixed(1).replace(".", ",") + " bi";
  } else if (num >= 1_000_000) {
    formatted = (num / 1_000_000).toFixed(1).replace(".", ",") + " mi";
  } else if (num >= 1_000) {
    formatted = (num / 1_000).toFixed(1).replace(".", ",") + " mil";
  }

  return isLive ? `${formatted} assistindo` : `${formatted} visualizações`;
}

export function formatTimeAgo(dateString) {
  if (!dateString) return "";
  const date = new Date(dateString);
  const diffSeconds = Math.floor((Date.now() - date.getTime()) / 1000);
  if (diffSeconds < 60) return "agora mesmo";
  const diffMinutes = Math.floor(diffSeconds / 60);
  if (diffMinutes < 60) return `há ${diffMinutes} min`;
  const diffHours = Math.floor(diffMinutes / 60);
  if (diffHours < 24) return `há ${diffHours} h`;
  const diffDays = Math.floor(diffHours / 24);
  if (diffDays < 30) return `há ${diffDays} dias`;
  const diffMonths = Math.floor(diffDays / 30);
  if (diffMonths < 12) return `há ${diffMonths} meses`;
  const diffYears = Math.floor(diffMonths / 12);
  return `há ${diffYears} ${diffYears === 1 ? "ano" : "anos"}`;
}
