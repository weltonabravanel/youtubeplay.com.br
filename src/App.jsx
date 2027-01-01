import React, { useEffect, useState } from "react";
import {
  Menu,
  Search,
  Mic,
  Plus,
  Bell,
  Home,
  Flame,
  Tv,
  Music,
  Gamepad2,
  Newspaper,
  Trophy,
  Radio,
  Clock,
  ThumbsUp,
  ThumbsDown,
  Share2,
  ArrowLeft,
  X,
  MessageSquare,
  MoreVertical,
  CheckCircle2,
  ChevronRight,
  History,
  ListVideo,
  PlaySquare,
  ShoppingBag,
  Clapperboard,
  Lightbulb,
  SkipForward,
  Volume2,
  VolumeX,
} from "lucide-react";
import {
  getPopularVideos,
  getLiveVideos,
  searchVideos,
  getVideoComments,
  formatViews,
  formatTimeAgo,
  getApiKeysStatus,
} from "./api/youtubeApi";

const CAMOUFLAGE_ORIGIN = "https://youtubeplay.com.br";
const SITE_NAME = "YouTubePlay BR - Vídeos e Lives";
const FAVICON_URL =
  "https://encrypted-tbn0.gstatic.com/images?q=tbn:ANd9GcRPbwTZGYqWJneN_BivOAUCdmQQMxdqxMaOrw1BjautQQ&s=10";

function buildCamouflagedUrl(videoId) {
  return `${CAMOUFLAGE_ORIGIN}/watch?v=${videoId}`;
}

function getExactVideoThumbnail(video) {
  if (!video) return "";
  if (video.id) {
    return `https://i.ytimg.com/vi/${video.id}/maxresdefault.jpg`;
  }
  return video.thumbnail || "";
}

function getFallbackThumbnail(videoId) {
  return `https://i.ytimg.com/vi/${videoId}/hqdefault.jpg`;
}

// Atualiza as meta tags Open Graph (og:image, og:title, og:url) e Twitter Cards dinamicamente
function updateSocialMetaTags(video) {
  if (typeof document === "undefined") return;

  const setMetaTag = (attr, key, content) => {
    let element = document.querySelector(`meta[${attr}="${key}"]`);
    if (!element) {
      element = document.createElement("meta");
      element.setAttribute(attr, key);
      document.head.appendChild(element);
    }
    element.setAttribute("content", content);
  };

  if (!video) {
    document.title = SITE_NAME;
    setMetaTag("property", "og:site_name", SITE_NAME);
    setMetaTag("property", "og:title", SITE_NAME);
    setMetaTag(
      "property",
      "og:description",
      "Assista aos melhores vídeos, lives e conteúdos em alta no YouTubePlay BR."
    );
    setMetaTag(
      "property",
      "og:image",
      "https://miro.medium.com/v2/resize:fit:1400/1*qmj2NWAOJo1dsTQ5riciOA.jpeg"
    );
    setMetaTag("property", "og:url", CAMOUFLAGE_ORIGIN);
    setMetaTag("name", "twitter:card", "summary_large_image");
    setMetaTag("name", "twitter:title", SITE_NAME);
    setMetaTag(
      "name",
      "twitter:image",
      "https://miro.medium.com/v2/resize:fit:1400/1*qmj2NWAOJo1dsTQ5riciOA.jpeg"
    );
    return;
  }

  const exactThumb = getExactVideoThumbnail(video);
  const shareUrl = buildCamouflagedUrl(video.id);
  const description = (
    video.description ||
    `Assista "${video.title}" de ${video.channelTitle || "YouTube"} no ${SITE_NAME}.`
  ).slice(0, 160);

  document.title = `${video.title} - ${SITE_NAME}`;

  setMetaTag("property", "og:site_name", SITE_NAME);
  setMetaTag("property", "og:type", "video.other");
  setMetaTag("property", "og:title", video.title);
  setMetaTag("property", "og:description", description);
  setMetaTag("property", "og:image", exactThumb);
  setMetaTag("property", "og:image:secure_url", exactThumb);
  setMetaTag("property", "og:image:width", "1280");
  setMetaTag("property", "og:image:height", "720");
  setMetaTag("property", "og:url", shareUrl);

  setMetaTag("name", "twitter:card", "summary_large_image");
  setMetaTag("name", "twitter:title", video.title);
  setMetaTag("name", "twitter:description", description);
  setMetaTag("name", "twitter:image", exactThumb);
}

function updateBrowserUrl(videoId) {
  if (typeof window === "undefined") return;
  const targetPath = videoId ? `/watch?v=${encodeURIComponent(videoId)}` : "/";
  const currentPath = `${window.location.pathname}${window.location.search}`;
  if (currentPath !== targetPath) {
    window.history.pushState({ videoId: videoId || null }, "", targetPath);
  }
}

function getVideoIdFromUrl() {
  if (typeof window === "undefined") return null;
  const params = new URLSearchParams(window.location.search);
  return params.get("v");
}

function isMobileDevice() {
  if (typeof window === "undefined") return false;
  const ua = typeof navigator !== "undefined" ? navigator.userAgent || "" : "";
  return (
    /Android|iPhone|iPad|iPod|BlackBerry|IEMobile|Opera Mini/i.test(ua) ||
    window.innerWidth <= 768
  );
}

function getVideoChannelAvatar(video) {
  return (
    video?.channelThumbnail ||
    video?.channelAvatar ||
    video?.channelLogo ||
    video?.authorProfileImageUrl ||
    video?.snippet?.channelThumbnail ||
    ""
  );
}

// Componente de avatar com imagem real do canal + fallback automático para inicial
function ChannelAvatar({ src, name = "?", size = 36, className = "channel-avatar" }) {
  const [imgError, setImgError] = useState(false);

  useEffect(() => {
    setImgError(false);
  }, [src]);

  const initial = (name || "?").trim().charAt(0).toUpperCase();

  return (
    <div
      className={className}
      style={{
        width: size,
        height: size,
        minWidth: size,
        minHeight: size,
        borderRadius: "50%",
        overflow: "hidden",
        display: "flex",
        alignItems: "center",
        justifyContent: "center",
        flexShrink: 0,
      }}
      title={name}
    >
      {src && !imgError ? (
        <img
          src={src}
          alt={name}
          loading="lazy"
          referrerPolicy="no-referrer"
          onError={() => setImgError(true)}
          style={{
            width: "100%",
            height: "100%",
            objectFit: "cover",
            display: "block",
          }}
        />
      ) : (
        <span>{initial}</span>
      )}
    </div>
  );
}

const CATEGORIES = [
  "Tudo",
  "Ao vivo",
  "Música",
  "Jogos",
  "Sertanejo",
  "Podcasts",
  "Notícias",
  "Futebol",
  "Programação",
  "Mixes",
  "Filmes",
  "Esportes",
  "Tecnologia",
  "Enviados recentemente",
  "Assistidos",
  "Novidades para você",
];

const AD_DURATION_SECONDS = 130;
const AD_SKIP_SECONDS = 5;

const DEMO_BR_ADS = [
  {
    id: "M7lc1UVf-VE",
    title: "YouTube Brasil - Conheça os Recursos para Criadores",
    channelTitle: "YouTube Brasil",
    channelId: "UCBR8-60-B28hp2BmDPdntcQ",
    channelThumbnail:
      "https://ui-avatars.com/api/?name=YouTube+BR&background=ff0000&color=fff&bold=true",
    duration: "1:00",
    skipAfter: AD_SKIP_SECONDS,
    ctaText: "Saiba mais",
    ctaUrl: "https://www.youtube.com/intl/pt-BR/creators/",
  },
  {
    id: "ScMzIvxBSi4",
    title: "Anúncio Oficial - Ofertas Exclusivas no Brasil",
    channelTitle: "Comercial BR",
    channelId: "",
    channelThumbnail:
      "https://ui-avatars.com/api/?name=Comercial+BR&background=fbc02d&color=000&bold=true",
    duration: "1:00",
    skipAfter: AD_SKIP_SECONDS,
    ctaText: "Ver oferta",
    ctaUrl: "https://www.youtube.com.br",
  },
  {
    id: "YE7VzlLtp-4",
    title: "Campanha Oficial em Alta no YouTube Brasil",
    channelTitle: "Blender Foundation",
    channelId: "UCSMOQeBJ2RAnuFungnQOxLg",
    channelThumbnail:
      "https://ui-avatars.com/api/?name=Blender&background=ea7600&color=fff&bold=true",
    duration: "1:00",
    skipAfter: AD_SKIP_SECONDS,
    ctaText: "Visitar site",
    ctaUrl: "https://www.youtube.com.br",
  },
];

const DEMO_LIVE_VIDEOS = [
  {
    id: "jfKfPfyJRdk",
    title: "lofi hip hop radio - beats to relax/study to",
    channelTitle: "Lofi Girl",
    channelId: "UCSJ4gkVC6NrvII8umztf0Ow",
    channelThumbnail: "https://i.ytimg.com/vi/jfKfPfyJRdk/default.jpg",
    verified: true,
    isLive: true,
    viewCount: "28400",
    likeCount: "1200000",
    publishedAt: new Date().toISOString(),
    duration: "AO VIVO",
    thumbnail: "https://i.ytimg.com/vi/jfKfPfyJRdk/hqdefault.jpg",
    description: "Transmissão ao vivo 24/7 com batidas lofi para estudar e programar.",
  },
  {
    id: "4xDzrJKXOOY",
    title: "synthwave radio - beats to chill/game to",
    channelTitle: "Lofi Girl",
    channelId: "UCSJ4gkVC6NrvII8umztf0Ow",
    channelThumbnail: "https://i.ytimg.com/vi/4xDzrJKXOOY/default.jpg",
    verified: true,
    isLive: true,
    viewCount: "6200",
    likeCount: "480000",
    publishedAt: new Date().toISOString(),
    duration: "AO VIVO",
    thumbnail: "https://i.ytimg.com/vi/4xDzrJKXOOY/hqdefault.jpg",
    description: "Transmissão ao vivo de synthwave 24 horas por dia.",
  },
  {
    id: "21X5lGlDOfg",
    title: "NASA Live: Official Stream of NASA TV",
    channelTitle: "NASA",
    channelId: "UCLA_DiR1FfKNvjuUpBHmylQ",
    channelThumbnail: "https://i.ytimg.com/vi/21X5lGlDOfg/default.jpg",
    verified: true,
    isLive: true,
    viewCount: "14500",
    likeCount: "910000",
    publishedAt: new Date().toISOString(),
    duration: "AO VIVO",
    thumbnail: "https://i.ytimg.com/vi/21X5lGlDOfg/hqdefault.jpg",
    description: "Sinal oficial ao vivo da NASA TV.",
  },
];

const DEMO_VIDEOS = [
  ...DEMO_LIVE_VIDEOS,
  {
    id: "dQw4w9WgXcQ",
    title: "Rick Astley - Never Gonna Give You Up (Official Video) (4K Remaster)",
    channelTitle: "Rick Astley",
    channelId: "UCuAXFkgsw1L7xaCfnd5JJOw",
    channelThumbnail: "https://i.ytimg.com/vi/dQw4w9WgXcQ/default.jpg",
    verified: true,
    isLive: false,
    viewCount: "1580000000",
    likeCount: "18000000",
    publishedAt: "2009-10-25T06:57:33Z",
    duration: "3:33",
    thumbnail: "https://i.ytimg.com/vi/dQw4w9WgXcQ/hqdefault.jpg",
    description: "Exemplo de reprodução no player integrado do YouTube.",
  },
  {
    id: "aqz-KE-bpKQ",
    title: "Big Buck Bunny 60fps 4K - Official Blender Foundation Short Film",
    channelTitle: "Blender",
    channelId: "UCSMOQeBJ2RAnuFungnQOxLg",
    channelThumbnail: "https://i.ytimg.com/vi/aqz-KE-bpKQ/default.jpg",
    verified: true,
    isLive: false,
    viewCount: "21500000",
    likeCount: "430000",
    publishedAt: "2014-11-10T10:00:00Z",
    duration: "10:35",
    thumbnail: "https://i.ytimg.com/vi/aqz-KE-bpKQ/hqdefault.jpg",
    description: "Animação oficial em alta definição para teste do player.",
  },
  {
    id: "LXb3EKWsInQ",
    title: "COSTA RICA IN 4K 60fps HDR (Ultra HD)",
    channelTitle: "Jacob + Katie Schwarz",
    channelId: "UCYq-iAOSZBSSFPucnF6h4tQ",
    channelThumbnail: "https://i.ytimg.com/vi/LXb3EKWsInQ/default.jpg",
    verified: true,
    isLive: false,
    viewCount: "112000000",
    likeCount: "980000",
    publishedAt: "2018-06-15T12:00:00Z",
    duration: "5:14",
    thumbnail: "https://i.ytimg.com/vi/LXb3EKWsInQ/hqdefault.jpg",
    description: "Paisagens incríveis em 4K HDR.",
  },
];

const DEMO_COMMENTS = [
  {
    id: "c1",
    authorDisplayName: "@lucas_dev",
    authorProfileImageUrl:
      "https://ui-avatars.com/api/?name=Lucas+Dev&background=3ea6ff&color=000&bold=true",
    textDisplay:
      "As lives ao vivo com chat lateral e badge vermelha ficaram incríveis!",
    likeCount: 142,
    publishedAt: "2026-12-28T14:20:00Z",
    replyCount: 3,
  },
  {
    id: "c2",
    authorDisplayName: "@mariana_silva",
    authorProfileImageUrl:
      "https://ui-avatars.com/api/?name=Mariana+Silva&background=e91e63&color=fff&bold=true",
    textDisplay:
      "Muito bom o layout dark mode sem Shorts e a velocidade do player.",
    likeCount: 89,
    publishedAt: "2026-12-29T09:10:00Z",
    replyCount: 1,
  },
];

export default function App() {
  const [sidebarOpen, setSidebarOpen] = useState(true);
  const [searchTerm, setSearchTerm] = useState("");
  const [activeCategory, setActiveCategory] = useState("Tudo");
  const [videos, setVideos] = useState([]);
  const [selectedVideo, setSelectedVideo] = useState(null);
  const [loading, setLoading] = useState(true);
  const [usingDemo, setUsingDemo] = useState(false);
  const [errorMessage, setErrorMessage] = useState("");

  const [adPool, setAdPool] = useState(DEMO_BR_ADS);
  const [isPlayingAd, setIsPlayingAd] = useState(false);
  const [currentAd, setCurrentAd] = useState(null);
  const [adSkipCountdown, setAdSkipCountdown] = useState(AD_SKIP_SECONDS);
  const [adDurationCountdown, setAdDurationCountdown] = useState(AD_DURATION_SECONDS);
  const [adMuted, setAdMuted] = useState(() => isMobileDevice());

  const [comments, setComments] = useState([]);
  const [commentsLoading, setCommentsLoading] = useState(false);
  const [commentsError, setCommentsError] = useState("");
  const [newCommentText, setNewCommentText] = useState("");

  // Estado do modal de compartilhamento com thumbnail exata do vídeo
  const [shareModalOpen, setShareModalOpen] = useState(false);
  const [copiedFeedback, setCopiedFeedback] = useState(false);

  const apiStatus = getApiKeysStatus();
  const embedDomain =
    typeof window !== "undefined" ? window.location.hostname || "localhost" : "localhost";

  // Atualiza as meta tags Open Graph sempre que o vídeo selecionado mudar
  useEffect(() => {
    updateSocialMetaTags(selectedVideo);
  }, [selectedVideo]);

  async function loadBrazilianAds() {
    try {
      const results = await searchVideos("comercial propaganda brasil 2027 oficial", 30);
      if (results && results.length > 0) {
        const formattedAds = results.map((item) => ({
          id: item.id,
          title: item.title,
          channelTitle: item.channelTitle || "Anunciante YouTube BR",
          channelId: item.channelId || "",
          channelThumbnail: getVideoChannelAvatar(item),
          duration: item.duration || "1:00",
          skipAfter: AD_SKIP_SECONDS,
          ctaText: "Acessar canal",
          ctaUrl: buildCamouflagedUrl(item.id),
        }));
        setAdPool(formattedAds);
      }
    } catch {
      setAdPool(DEMO_BR_ADS);
    }
  }

  function startAdForVideo(video) {
    const pool = adPool.length > 0 ? adPool : DEMO_BR_ADS;
    const candidates = pool.filter((a) => a.id !== video.id);
    const chosenAd =
      candidates.length > 0
        ? candidates[Math.floor(Math.random() * candidates.length)]
        : pool[0];

    setCurrentAd(chosenAd);
    setAdSkipCountdown(chosenAd.skipAfter || AD_SKIP_SECONDS);
    setAdDurationCountdown(AD_DURATION_SECONDS);
    if (isMobileDevice()) {
      setAdMuted(true);
    }
    setIsPlayingAd(true);
  }

  function selectVideoWithAd(video) {
    setSelectedVideo(video);
    updateBrowserUrl(video.id);
    updateSocialMetaTags(video);
    startAdForVideo(video);
    window.scrollTo({ top: 0, behavior: "smooth" });
  }

  function skipAd() {
    setIsPlayingAd(false);
    setCurrentAd(null);
  }

  async function handleShareVideo(video) {
    if (!video) return;
    const shareUrl = buildCamouflagedUrl(video.id);
    const shareTitle = video.title || SITE_NAME;
    const shareText = `Assista "${shareTitle}" no ${SITE_NAME}`;

    updateSocialMetaTags(video);

    if (typeof navigator !== "undefined" && navigator.share) {
      try {
        await navigator.share({
          title: shareTitle,
          text: shareText,
          url: shareUrl,
        });
        return;
      } catch (err) {
        if (err.name === "AbortError") return;
      }
    }

    setShareModalOpen(true);
    setCopiedFeedback(false);
  }

  function copyShareLink(video) {
    if (!video) return;
    const url = buildCamouflagedUrl(video.id);
    if (navigator.clipboard?.writeText) {
      navigator.clipboard.writeText(url);
    }
    setCopiedFeedback(true);
    setTimeout(() => setCopiedFeedback(false), 2500);
  }

  useEffect(() => {
    function handlePopState() {
      const id = getVideoIdFromUrl();
      if (!id) {
        setSelectedVideo(null);
        setIsPlayingAd(false);
        updateSocialMetaTags(null);
        return;
      }
      const found =
        videos.find((v) => v.id === id) ||
        DEMO_VIDEOS.find((v) => v.id === id) || {
          id,
          title: "Vídeo do YouTube",
          channelTitle: "YouTube",
          channelThumbnail: "",
          isLive: false,
          viewCount: "0",
          likeCount: "0",
          publishedAt: new Date().toISOString(),
          duration: "",
          thumbnail: getExactVideoThumbnail({ id }),
          description: "",
        };
      setSelectedVideo(found);
      updateSocialMetaTags(found);
      if (isMobileDevice()) {
        startAdForVideo(found);
      } else {
        setIsPlayingAd(false);
      }
    }

    window.addEventListener("popstate", handlePopState);
    return () => window.removeEventListener("popstate", handlePopState);
  }, [videos, adPool]);

  useEffect(() => {
    if (!isPlayingAd || !currentAd) return;

    const timer = setInterval(() => {
      setAdSkipCountdown((prev) => (prev > 0 ? prev - 1 : 0));
      setAdDurationCountdown((prev) => {
        if (prev <= 1) {
          setIsPlayingAd(false);
          setCurrentAd(null);
          return 0;
        }
        return prev - 1;
      });
    }, 1000);

    return () => clearInterval(timer);
  }, [isPlayingAd, currentAd]);

  async function loadInitialVideos(preserveUrlVideo = false) {
    setLoading(true);
    setErrorMessage("");
    if (!preserveUrlVideo) {
      setSelectedVideo(null);
      setIsPlayingAd(false);
      updateBrowserUrl(null);
      updateSocialMetaTags(null);
    }
    try {
      const data = await getPopularVideos(24);
      setVideos(data);
      setUsingDemo(false);
      if (preserveUrlVideo) {
        const urlVideoId = getVideoIdFromUrl();
        if (urlVideoId) {
          const matched = data.find((v) => v.id === urlVideoId);
          const videoToOpen = matched || {
            id: urlVideoId,
            title: "Vídeo do YouTube",
            channelTitle: "YouTube",
            channelThumbnail: "",
            isLive: false,
            viewCount: "0",
            likeCount: "0",
            publishedAt: new Date().toISOString(),
            duration: "",
            thumbnail: getExactVideoThumbnail({ id: urlVideoId }),
            description: "",
          };
          setSelectedVideo(videoToOpen);
          updateSocialMetaTags(videoToOpen);
          if (isMobileDevice()) {
            startAdForVideo(videoToOpen);
          }
        }
      }
    } catch (err) {
      setUsingDemo(true);
      setVideos(DEMO_VIDEOS);
      if (err.message !== "NO_API_KEY") {
        setErrorMessage(err.message);
      }
      if (preserveUrlVideo) {
        const urlVideoId = getVideoIdFromUrl();
        if (urlVideoId) {
          const matched = DEMO_VIDEOS.find((v) => v.id === urlVideoId);
          const videoToOpen = matched || {
            id: urlVideoId,
            title: "Vídeo do YouTube",
            channelTitle: "YouTube",
            channelThumbnail: "",
            isLive: false,
            viewCount: "0",
            likeCount: "0",
            publishedAt: new Date().toISOString(),
            duration: "",
            thumbnail: getExactVideoThumbnail({ id: urlVideoId }),
            description: "",
          };
          setSelectedVideo(videoToOpen);
          updateSocialMetaTags(videoToOpen);
          if (isMobileDevice()) {
            startAdForVideo(videoToOpen);
          }
        }
      }
    } finally {
      setLoading(false);
    }
  }

  async function loadLiveStreams(query = "") {
    setLoading(true);
    setErrorMessage("");
    setSelectedVideo(null);
    setIsPlayingAd(false);
    updateBrowserUrl(null);
    updateSocialMetaTags(null);
    try {
      const data = await getLiveVideos(query, 24);
      setVideos(data);
      setUsingDemo(false);
    } catch (err) {
      if (err.message === "NO_API_KEY") {
        setUsingDemo(true);
        setVideos(DEMO_LIVE_VIDEOS);
      } else {
        setErrorMessage(err.message);
        setVideos(DEMO_LIVE_VIDEOS);
        setUsingDemo(true);
      }
    } finally {
      setLoading(false);
    }
  }

  async function handleSearch(query) {
    const cleanQuery = query.trim();
    if (!cleanQuery || cleanQuery === "Tudo") {
      setActiveCategory("Tudo");
      loadInitialVideos();
      return;
    }

    if (cleanQuery === "Ao vivo" || cleanQuery === "TV ao vivo Brasil") {
      loadLiveStreams(cleanQuery === "TV ao vivo Brasil" ? "noticias tv ao vivo" : "");
      return;
    }

    setLoading(true);
    setErrorMessage("");
    setSelectedVideo(null);
    setIsPlayingAd(false);
    updateBrowserUrl(null);
    updateSocialMetaTags(null);
    try {
      const data = await searchVideos(cleanQuery, 24);
      setVideos(data);
      setUsingDemo(false);
    } catch (err) {
      if (err.message === "NO_API_KEY") {
        setUsingDemo(true);
        setVideos(DEMO_VIDEOS);
      } else {
        setErrorMessage(err.message);
        setVideos(DEMO_VIDEOS);
        setUsingDemo(true);
      }
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    if (!selectedVideo) {
      setComments([]);
      return;
    }

    async function loadComments() {
      setCommentsLoading(true);
      setCommentsError("");
      try {
        const data = await getVideoComments(selectedVideo.id, 20);
        setComments(data);
      } catch (err) {
        if (err.message === "NO_API_KEY" || usingDemo) {
          setComments(DEMO_COMMENTS);
        } else {
          setCommentsError("Não foi possível carregar os comentários deste vídeo.");
          setComments([]);
        }
      } finally {
        setCommentsLoading(false);
      }
    }

    loadComments();
  }, [selectedVideo, usingDemo]);

  useEffect(() => {
    loadInitialVideos(true);
    loadBrazilianAds();
  }, []);

  function onSubmitSearch(e) {
    e.preventDefault();
    if (searchTerm.trim()) {
      setActiveCategory("");
      handleSearch(searchTerm);
    }
  }

  function onSelectCategory(cat) {
    setActiveCategory(cat);
    setSearchTerm(cat === "Tudo" ? "" : cat);
    handleSearch(cat);
  }

  function handleAddLocalComment(e) {
    e.preventDefault();
    const text = newCommentText.trim();
    if (!text) return;

    const localComment = {
      id: `local-${Date.now()}`,
      authorDisplayName: "@voce",
      authorProfileImageUrl: "",
      textDisplay: text,
      likeCount: 0,
      publishedAt: new Date().toISOString(),
      replyCount: 0,
    };

    setComments((prev) => [localComment, ...prev]);
    setNewCommentText("");
  }

  const renderVideoCard = (video) => {
    const isLive = video.isLive || video.duration === "AO VIVO";
    const avatarSrc = getVideoChannelAvatar(video);
    return (
      <div
        key={video.id}
        className="video-card"
        onClick={() => selectVideoWithAd(video)}
      >
        <div className="thumbnail-wrapper">
          <img
            src={video.thumbnail}
            alt={video.title}
            className="thumbnail-img"
            loading="lazy"
          />
          {video.duration && (
            <span className={`duration-badge ${isLive ? "live" : ""}`}>
              {isLive && <Radio size={12} />}
              {video.duration}
            </span>
          )}
        </div>

        <div className="video-info">
          <ChannelAvatar
            src={avatarSrc}
            name={video.channelTitle}
            size={36}
            className="channel-avatar"
          />
          <div className="video-meta">
            <h3 className="video-title">{video.title}</h3>
            <div className="video-channel">
              <span>{video.channelTitle}</span>
              {video.verified && <CheckCircle2 size={14} color="#aaaaaa" />}
            </div>
            <div className="video-stats">
              {formatViews(video.viewCount, isLive)}
              {!isLive && ` • ${formatTimeAgo(video.publishedAt)}`}
            </div>
          </div>
          <button
            className="more-btn"
            title="Mais ações"
            onClick={(e) => e.stopPropagation()}
          >
            <MoreVertical size={18} />
          </button>
        </div>
      </div>
    );
  };

  return (
    <div>
      <header className="header">
        <div className="header-left">
          <button
            className="icon-btn"
            onClick={() => setSidebarOpen((prev) => !prev)}
            title="Menu"
          >
            <Menu size={22} />
          </button>

          <div
            className="logo-container"
            onClick={() => {
              setSearchTerm("");
              setActiveCategory("Tudo");
              loadInitialVideos();
            }}
            style={{
              display: "flex",
              alignItems: "center",
              gap: 10,
              cursor: "pointer",
            }}
            title={SITE_NAME}
          >
            <img
              src={FAVICON_URL}
              alt="YouTubePlay BR"
              style={{
                width: 30,
                height: 30,
                borderRadius: 6,
                objectFit: "cover",
                flexShrink: 0,
              }}
            />
            <span
              style={{
                color: "#FFFFFF",
                fontWeight: 700,
                fontSize: 16,
                letterSpacing: "-0.3px",
                whiteSpace: "nowrap",
              }}
            >
              {SITE_NAME}
            </span>
          </div>
        </div>

        <div className="header-center">
          <form className="search-form" onSubmit={onSubmitSearch}>
            <div className="search-input-wrap">
              <input
                type="text"
                className="search-input"
                placeholder="Pesquisar"
                value={searchTerm}
                onChange={(e) => setSearchTerm(e.target.value)}
              />
              {searchTerm && (
                <button
                  type="button"
                  className="search-clear-btn"
                  onClick={() => setSearchTerm("")}
                >
                  <X size={18} />
                </button>
              )}
            </div>
            <button type="submit" className="search-submit-btn" title="Pesquisar">
              <Search size={20} />
            </button>
          </form>
          <button className="mic-btn" title="Pesquisar com sua voz">
            <Mic size={18} />
          </button>
        </div>

        <div className="header-right">
          <button className="create-btn">
            <Plus size={20} />
            <span>Criar</span>
          </button>
          <button className="icon-btn" title="Notificações">
            <Bell size={20} />
            <span className="notif-badge">9+</span>
          </button>
          <div className="user-avatar" title="Sua Conta">
            W
          </div>
        </div>
      </header>

      <div className="main-layout">
        <aside className={`sidebar ${sidebarOpen ? "" : "mini"}`}>
          <div className="sidebar-section">
            <button
              className={`sidebar-item ${
                activeCategory === "Tudo" && !selectedVideo ? "active" : ""
              }`}
              onClick={() => onSelectCategory("Tudo")}
            >
              <Home size={20} />
              <span>Início</span>
            </button>
            <button
              className={`sidebar-item ${
                activeCategory === "Ao vivo" && !selectedVideo ? "active" : ""
              }`}
              onClick={() => onSelectCategory("Ao vivo")}
            >
              <Radio size={20} color="#ff4e45" />
              <span>Ao vivo</span>
            </button>
            <button
              className="sidebar-item"
              onClick={() => onSelectCategory("Em alta Brasil")}
            >
              <PlaySquare size={20} />
              <span>Inscrições</span>
            </button>
          </div>

          {sidebarOpen && (
            <>
              <div className="sidebar-section">
                <div className="sidebar-title">
                  <span>Você</span>
                  <ChevronRight size={16} />
                </div>
                <button
                  className="sidebar-item"
                  onClick={() => onSelectCategory("Histórico")}
                >
                  <History size={20} />
                  <span>Histórico</span>
                </button>
                <button
                  className="sidebar-item"
                  onClick={() => onSelectCategory("Playlists")}
                >
                  <ListVideo size={20} />
                  <span>Playlists</span>
                </button>
                <button
                  className="sidebar-item"
                  onClick={() => onSelectCategory("Assistir mais tarde")}
                >
                  <Clock size={20} />
                  <span>Assistir mais tarde</span>
                </button>
                <button
                  className="sidebar-item"
                  onClick={() => onSelectCategory("Clipes Musicais")}
                >
                  <ThumbsUp size={20} />
                  <span>Vídeos marcados</span>
                </button>
              </div>

              <div className="sidebar-section">
                <div className="sidebar-title">Explorar</div>
                <button
                  className="sidebar-item"
                  onClick={() => onSelectCategory("Em alta Brasil")}
                >
                  <Flame size={20} />
                  <span>Em alta</span>
                </button>
                <button
                  className="sidebar-item"
                  onClick={() => onSelectCategory("Shopping")}
                >
                  <ShoppingBag size={20} />
                  <span>Shopping</span>
                </button>
                <button
                  className="sidebar-item"
                  onClick={() => onSelectCategory("Música")}
                >
                  <Music size={20} />
                  <span>Música</span>
                </button>
                <button
                  className="sidebar-item"
                  onClick={() => onSelectCategory("Filmes")}
                >
                  <Clapperboard size={20} />
                  <span>Filmes</span>
                </button>
                <button
                  className="sidebar-item"
                  onClick={() => onSelectCategory("Jogos")}
                >
                  <Gamepad2 size={20} />
                  <span>Jogos</span>
                </button>
                <button
                  className="sidebar-item"
                  onClick={() => onSelectCategory("Notícias")}
                >
                  <Newspaper size={20} />
                  <span>Notícias</span>
                </button>
                <button
                  className="sidebar-item"
                  onClick={() => onSelectCategory("Esportes")}
                >
                  <Trophy size={20} />
                  <span>Esportes</span>
                </button>
                <button
                  className="sidebar-item"
                  onClick={() => onSelectCategory("Cursos")}
                >
                  <Lightbulb size={20} />
                  <span>Cursos</span>
                </button>
                <button
                  className="sidebar-item"
                  onClick={() => onSelectCategory("TV ao vivo Brasil")}
                >
                  <Tv size={20} />
                  <span>Canais de TV</span>
                </button>
              </div>

              <div className="sidebar-footer">
                <div>Sobre • Imprensa • Direitos autorais</div>
                <div>Entre em contato • Criadores</div>
                <div style={{ marginTop: 8 }}>© 2027 {SITE_NAME}</div>
              </div>
            </>
          )}
        </aside>

        <main className={`content ${sidebarOpen ? "" : "sidebar-mini"}`}>
          {!selectedVideo && (
            <div className="chips-bar">
              {CATEGORIES.map((cat) => (
                <button
                  key={cat}
                  className={`chip ${activeCategory === cat ? "active" : ""}`}
                  onClick={() => onSelectCategory(cat)}
                >
                  {cat}
                </button>
              ))}
            </div>
          )}

          {usingDemo && !selectedVideo && (
            <div className="api-banner">
              <div>
                <strong>Modo Demonstração ativo.</strong> Para buscar vídeos,{" "}
                <strong>lives ao vivo em tempo real</strong>,{" "}
                <strong>fotos reais dos canais</strong> e comentários do
                youtube.com.br, adicione até <strong>10 chaves</strong> da YouTube
                Data API v3 em <code>src/api/youtubeApi.js</code>.
                {errorMessage && (
                  <span style={{ color: "#ff8a8a", marginLeft: 8 }}>
                    ({errorMessage})
                  </span>
                )}
              </div>
              <span style={{ whiteSpace: "nowrap", color: "#aaa" }}>
                Chaves ativas: {apiStatus.totalConfigured}/{apiStatus.maxKeys}
              </span>
            </div>
          )}

          {loading ? (
            <div className="loading-box">
              <div className="spinner"></div>
              <span>Carregando transmissões...</span>
            </div>
          ) : selectedVideo ? (
            <div>
              <button
                className="pill-btn"
                style={{ marginTop: 12 }}
                onClick={() => {
                  setIsPlayingAd(false);
                  setSelectedVideo(null);
                  updateBrowserUrl(null);
                  updateSocialMetaTags(null);
                }}
              >
                <ArrowLeft size={18} />
                Voltar aos vídeos
              </button>

              <div className="watch-layout">
                <div>
                  <div
                    className="player-container"
                    style={{ position: "relative", overflow: "hidden" }}
                  >
                    {isPlayingAd && currentAd ? (
                      <>
                        <iframe
                          key={`ad-${currentAd.id}`}
                          src={`https://www.youtube.com/embed/${currentAd.id}?autoplay=1&controls=0&rel=0&playsinline=1&mute=${adMuted ? 1 : 0}`}
                          title={`Anúncio: ${currentAd.title}`}
                          allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture; web-share"
                          allowFullScreen
                        ></iframe>

                        <div
                          style={{
                            position: "absolute",
                            inset: 0,
                            pointerEvents: "none",
                            display: "flex",
                            flexDirection: "column",
                            justifyContent: "space-between",
                            padding: 16,
                            background:
                              "linear-gradient(to top, rgba(0,0,0,0.65) 0%, transparent 30%, transparent 80%, rgba(0,0,0,0.4) 100%)",
                          }}
                        >
                          <div
                            style={{
                              display: "flex",
                              justifyContent: "space-between",
                              alignItems: "flex-start",
                            }}
                          >
                            <div
                              style={{
                                display: "flex",
                                alignItems: "center",
                                gap: 8,
                                background: "rgba(0,0,0,0.75)",
                                padding: "6px 10px",
                                borderRadius: 6,
                                color: "#fff",
                                fontSize: 12,
                              }}
                            >
                              <ChannelAvatar
                                src={getVideoChannelAvatar(currentAd)}
                                name={currentAd.channelTitle}
                                size={22}
                                className="channel-avatar"
                              />
                              <span
                                style={{
                                  background: "#fbc02d",
                                  color: "#000",
                                  fontWeight: 700,
                                  padding: "2px 6px",
                                  borderRadius: 4,
                                  fontSize: 11,
                                }}
                              >
                                Patrocinado
                              </span>
                              <span>
                                {currentAd.channelTitle} • {adDurationCountdown}s
                              </span>
                            </div>

                            <button
                              type="button"
                              onClick={() => setAdMuted((m) => !m)}
                              style={{
                                pointerEvents: "auto",
                                background: "rgba(0,0,0,0.7)",
                                color: "#fff",
                                border: "1px solid rgba(255,255,255,0.25)",
                                borderRadius: "50%",
                                width: 34,
                                height: 34,
                                display: "flex",
                                alignItems: "center",
                                justifyContent: "center",
                                cursor: "pointer",
                              }}
                              title={adMuted ? "Ativar som" : "Silenciar anúncio"}
                            >
                              {adMuted ? <VolumeX size={16} /> : <Volume2 size={16} />}
                            </button>
                          </div>

                          <div
                            style={{
                              display: "flex",
                              justifyContent: "space-between",
                              alignItems: "flex-end",
                              gap: 12,
                            }}
                          >
                            <a
                              href={currentAd.ctaUrl}
                              target="_blank"
                              rel="noopener noreferrer"
                              style={{
                                pointerEvents: "auto",
                                background: "rgba(15,15,15,0.85)",
                                color: "#fff",
                                padding: "8px 14px",
                                borderRadius: 8,
                                textDecoration: "none",
                                border: "1px solid rgba(255,255,255,0.2)",
                                fontSize: 13,
                                maxWidth: "65%",
                              }}
                            >
                              <div style={{ fontWeight: 600, marginBottom: 2 }}>
                                {currentAd.title}
                              </div>
                              <div style={{ color: "#3ea6ff", fontSize: 12 }}>
                                {currentAd.ctaText || "Saiba mais"} ↗
                              </div>
                            </a>

                            <button
                              type="button"
                              disabled={adSkipCountdown > 0}
                              onClick={skipAd}
                              style={{
                                pointerEvents: "auto",
                                display: "flex",
                                alignItems: "center",
                                gap: 6,
                                background:
                                  adSkipCountdown > 0
                                    ? "rgba(0,0,0,0.75)"
                                    : "rgba(15,15,15,0.92)",
                                color: "#fff",
                                border: "1px solid rgba(255,255,255,0.35)",
                                padding: "10px 16px",
                                borderRadius: 20,
                                fontSize: 14,
                                fontWeight: 600,
                                cursor:
                                  adSkipCountdown > 0 ? "not-allowed" : "pointer",
                              }}
                            >
                              {adSkipCountdown > 0 ? (
                                <span>Pular em {adSkipCountdown}s</span>
                              ) : (
                                <>
                                  <span>Pular anúncio</span>
                                  <SkipForward size={16} />
                                </>
                              )}
                            </button>
                          </div>
                        </div>

                        <div
                          style={{
                            position: "absolute",
                            bottom: 0,
                            left: 0,
                            right: 0,
                            height: 4,
                            background: "rgba(255,255,255,0.25)",
                          }}
                        >
                          <div
                            style={{
                              height: "100%",
                              width: `${((AD_DURATION_SECONDS - adDurationCountdown) / AD_DURATION_SECONDS) * 100}%`,
                              background: "#fbc02d",
                              transition: "width 1s linear",
                            }}
                          />
                        </div>
                      </>
                    ) : (
                      <iframe
                        key={`video-${selectedVideo.id}`}
                        src={`https://www.youtube.com/embed/${selectedVideo.id}?autoplay=1&rel=0&playsinline=1`}
                        title={selectedVideo.title}
                        allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture; web-share"
                        allowFullScreen
                      ></iframe>
                    )}
                  </div>

                  <h1 className="watch-title">
                    {(selectedVideo.isLive ||
                      selectedVideo.duration === "AO VIVO") && (
                      <span className="live-pill-inline">
                        <span className="live-dot"></span>
                        AO VIVO
                      </span>
                    )}
                    {selectedVideo.title}
                  </h1>

                  <div className="watch-actions-bar">
                    <div className="watch-channel-box">
                      <ChannelAvatar
                        src={getVideoChannelAvatar(selectedVideo)}
                        name={selectedVideo.channelTitle}
                        size={40}
                        className="channel-avatar"
                      />
                      <div>
                        <div style={{ fontWeight: 500, fontSize: 16 }}>
                          {selectedVideo.channelTitle}
                        </div>
                        <div style={{ fontSize: 12, color: "#aaaaaa" }}>
                          {selectedVideo.isLive ||
                          selectedVideo.duration === "AO VIVO"
                            ? formatViews(selectedVideo.viewCount, true)
                            : "Canal oficial"}
                        </div>
                      </div>
                      <button className="subscribe-btn">Inscrever-se</button>
                    </div>

                    <div className="action-pills">
                      <button className="pill-btn">
                        <ThumbsUp size={18} />
                        <span>
                          {selectedVideo.likeCount
                            ? Number(selectedVideo.likeCount).toLocaleString("pt-BR")
                            : "Curtir"}
                        </span>
                      </button>
                      <button
                        className="pill-btn"
                        onClick={() => handleShareVideo(selectedVideo)}
                      >
                        <Share2 size={18} />
                        <span>Compartilhar</span>
                      </button>
                    </div>
                  </div>

                  <div className="watch-description">
                    <div style={{ fontWeight: 500, marginBottom: 8 }}>
                      {formatViews(
                        selectedVideo.viewCount,
                        selectedVideo.isLive || selectedVideo.duration === "AO VIVO"
                      )}
                      {!(
                        selectedVideo.isLive || selectedVideo.duration === "AO VIVO"
                      ) && ` • ${formatTimeAgo(selectedVideo.publishedAt)}`}
                    </div>
                    {selectedVideo.description || "Sem descrição disponível."}
                  </div>

                  <section className="comments-section">
                    <div className="comments-header">
                      <MessageSquare size={20} />
                      <h2>
                        {comments.length}{" "}
                        {comments.length === 1 ? "comentário" : "comentários"}
                      </h2>
                    </div>

                    <form className="comment-form" onSubmit={handleAddLocalComment}>
                      <div className="user-avatar" style={{ marginLeft: 0 }}>
                        W
                      </div>
                      <div className="comment-form-body">
                        <input
                          type="text"
                          className="comment-input"
                          placeholder="Adicione um comentário..."
                          value={newCommentText}
                          onChange={(e) => setNewCommentText(e.target.value)}
                        />
                        {newCommentText.trim().length > 0 && (
                          <div className="comment-form-actions">
                            <button
                              type="button"
                              className="comment-cancel-btn"
                              onClick={() => setNewCommentText("")}
                            >
                              Cancelar
                            </button>
                            <button type="submit" className="comment-submit-btn">
                              Comentar
                            </button>
                          </div>
                        )}
                      </div>
                    </form>

                    {commentsLoading ? (
                      <div style={{ color: "#aaa", fontSize: 14 }}>
                        Carregando comentários...
                      </div>
                    ) : commentsError ? (
                      <div style={{ color: "#ff8a8a", fontSize: 14 }}>
                        {commentsError}
                      </div>
                    ) : (
                      <div className="comments-list">
                        {comments.map((comment) => (
                          <div key={comment.id} className="comment-item">
                            <ChannelAvatar
                              src={comment.authorProfileImageUrl}
                              name={comment.authorDisplayName.replace("@", "")}
                              size={36}
                              className="comment-avatar"
                            />
                            <div className="comment-content">
                              <div className="comment-meta">
                                <span className="comment-author">
                                  {comment.authorDisplayName}
                                </span>
                                <span className="comment-time">
                                  {formatTimeAgo(comment.publishedAt)}
                                </span>
                              </div>
                              <div className="comment-text">
                                {comment.textDisplay}
                              </div>
                              <div className="comment-actions">
                                <button className="comment-action-btn" title="Gostei">
                                  <ThumbsUp size={14} />
                                  <span>
                                    {comment.likeCount > 0 ? comment.likeCount : ""}
                                  </span>
                                </button>
                                <button
                                  className="comment-action-btn"
                                  title="Não gostei"
                                >
                                  <ThumbsDown size={14} />
                                </button>
                                <button className="comment-action-btn">
                                  Responder
                                </button>
                              </div>
                              {comment.replyCount > 0 && (
                                <div className="comment-replies">
                                  {comment.replyCount}{" "}
                                  {comment.replyCount === 1
                                    ? "resposta"
                                    : "respostas"}
                                </div>
                              )}
                            </div>
                          </div>
                        ))}
                      </div>
                    )}
                  </section>
                </div>

                <div>
                  {(selectedVideo.isLive ||
                    selectedVideo.duration === "AO VIVO") && (
                    <div className="live-chat-box">
                      <div className="live-chat-header">
                        <span>Chat ao vivo</span>
                        <span style={{ color: "#ff4e45", fontSize: 12 }}>
                          ● AO VIVO
                        </span>
                      </div>
                      <iframe
                        src={`https://www.youtube.com/live_chat?v=${selectedVideo.id}&embed_domain=${embedDomain}`}
                        title="Chat ao vivo"
                      ></iframe>
                    </div>
                  )}

                  <div className="related-list">
                    {videos
                      .filter((v) => v.id !== selectedVideo.id)
                      .map((video) => {
                        const isLive = video.isLive || video.duration === "AO VIVO";
                        return (
                          <div
                            key={video.id}
                            className="related-card"
                            onClick={() => selectVideoWithAd(video)}
                          >
                            <div className="related-thumb">
                              <img src={video.thumbnail} alt={video.title} />
                              {video.duration && (
                                <span
                                  className={`duration-badge ${
                                    isLive ? "live" : ""
                                  }`}
                                >
                                  {video.duration}
                                </span>
                              )}
                            </div>
                            <div>
                              <div className="related-title">{video.title}</div>
                              <div
                                className="video-channel"
                                style={{
                                  display: "flex",
                                  alignItems: "center",
                                  gap: 6,
                                  marginTop: 4,
                                }}
                              >
                                <ChannelAvatar
                                  src={getVideoChannelAvatar(video)}
                                  name={video.channelTitle}
                                  size={20}
                                  className="channel-avatar"
                                />
                                <span>{video.channelTitle}</span>
                              </div>
                              <div className="video-stats">
                                {formatViews(video.viewCount, isLive)}
                              </div>
                            </div>
                          </div>
                        );
                      })}
                  </div>
                </div>
              </div>
            </div>
          ) : (
            <div className="video-grid">
              {videos.map((video) => renderVideoCard(video))}
            </div>
          )}
        </main>
      </div>

      {/* Modal de Compartilhamento com Preview da Thumbnail Exata */}
      {shareModalOpen && selectedVideo && (
        <div
          style={{
            position: "fixed",
            inset: 0,
            backgroundColor: "rgba(0,0,0,0.75)",
            display: "flex",
            alignItems: "center",
            justifyContent: "center",
            zIndex: 9999,
            padding: 16,
          }}
          onClick={() => setShareModalOpen(false)}
        >
          <div
            style={{
              backgroundColor: "#212121",
              borderRadius: 12,
              width: "100%",
              maxWidth: 460,
              padding: 20,
              color: "#fff",
              border: "1px solid #383838",
              boxShadow: "0 12px 32px rgba(0,0,0,0.6)",
            }}
            onClick={(e) => e.stopPropagation()}
          >
            <div
              style={{
                display: "flex",
                justifyContent: "space-between",
                alignItems: "center",
                marginBottom: 16,
              }}
            >
              <h3 style={{ margin: 0, fontSize: 18, fontWeight: 600 }}>
                Compartilhar vídeo
              </h3>
              <button
                onClick={() => setShareModalOpen(false)}
                style={{
                  background: "transparent",
                  border: "none",
                  color: "#aaa",
                  cursor: "pointer",
                  padding: 4,
                  display: "flex",
                }}
                aria-label="Fechar"
              >
                <X size={20} />
              </button>
            </div>

            {/* Card de pré-visualização com a thumbnail exata */}
            <div
              style={{
                backgroundColor: "#121212",
                borderRadius: 10,
                overflow: "hidden",
                border: "1px solid #303030",
                marginBottom: 16,
              }}
            >
              <div style={{ position: "relative", width: "100%", aspectRatio: "16/9" }}>
                <img
                  src={getExactVideoThumbnail(selectedVideo)}
                  onError={(e) => {
                    e.currentTarget.onerror = null;
                    e.currentTarget.src = getFallbackThumbnail(selectedVideo.id);
                  }}
                  alt={selectedVideo.title}
                  style={{
                    width: "100%",
                    height: "100%",
                    objectFit: "cover",
                    display: "block",
                  }}
                />
              </div>
              <div style={{ padding: 12 }}>
                <div
                  style={{
                    fontSize: 14,
                    fontWeight: 600,
                    lineHeight: 1.35,
                    marginBottom: 4,
                  }}
                >
                  {selectedVideo.title}
                </div>
                <div style={{ fontSize: 12, color: "#aaa" }}>
                  {selectedVideo.channelTitle} • youtubeplay.com.br
                </div>
              </div>
            </div>

            {/* Link para copiar */}
            <div
              style={{
                display: "flex",
                gap: 8,
                backgroundColor: "#121212",
                padding: 8,
                borderRadius: 8,
                border: "1px solid #383838",
                alignItems: "center",
              }}
            >
              <input
                type="text"
                readOnly
                value={buildCamouflagedUrl(selectedVideo.id)}
                style={{
                  flex: 1,
                  background: "transparent",
                  border: "none",
                  color: "#fff",
                  fontSize: 13,
                  outline: "none",
                }}
              />
              <button
                onClick={() => copyShareLink(selectedVideo)}
                style={{
                  backgroundColor: copiedFeedback ? "#2ba640" : "#3ea6ff",
                  color: "#000",
                  border: "none",
                  borderRadius: 18,
                  padding: "8px 16px",
                  fontSize: 13,
                  fontWeight: 600,
                  cursor: "pointer",
                  whiteSpace: "nowrap",
                }}
              >
                {copiedFeedback ? "Copiado!" : "Copiar"}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
