import React, { useEffect, useState, useRef } from "react";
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
  ChevronLeft,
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
const CREATORS_REFRESH_INTERVAL_MS = 10 * 60 * 1000; // 10 minutos
const CREATORS_STORAGE_KEY = "ytplay_instagram_creators_v3";
const CREATORS_MAX_COUNT = 30;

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
    document.title = "YouTube Play";
    setMetaTag("property", "og:title", "YouTube Play");
    setMetaTag("property", "og:description", "Assista a vídeos e transmissões ao vivo no YouTube Play.");
    setMetaTag("property", "og:image", `${CAMOUFLAGE_ORIGIN}/og-default.jpg`);
    setMetaTag("property", "og:url", CAMOUFLAGE_ORIGIN);
    setMetaTag("name", "twitter:card", "summary_large_image");
    setMetaTag("name", "twitter:title", "YouTube Play");
    setMetaTag("name", "twitter:image", `${CAMOUFLAGE_ORIGIN}/og-default.jpg`);
    return;
  }

  const exactThumb = getExactVideoThumbnail(video);
  const shareUrl = buildCamouflagedUrl(video.id);
  const description = (video.description || `Assista "${video.title}" de ${video.channelTitle || "YouTube"} no YouTube Play.`).slice(0, 160);

  document.title = `${video.title} - YouTube Play`;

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

const CREATORS_POOL_QUERIES = [
  "maiores youtubers brasil 2027",
  "podcasts populares brasil cortes",
  "criadores de conteudo tecnologia brasil",
  "streamers games brasil ao vivo",
  "cantores sertanejo clipes oficiais",
  "noticias ao vivo brasil hoje",
  "humor comedia brasil youtube",
  "futebol resenha canais brasil",
];

// Extrai até 30 criadores únicos a partir de uma lista de vídeos
function extractUniqueCreators(videoList = []) {
  const seen = new Set();
  const creators = [];

  for (const v of videoList) {
    const channelId = v.channelId || v.channelTitle;
    if (!channelId || seen.has(channelId)) continue;
    seen.add(channelId);

    const avatar = getVideoChannelAvatar(v) || v.thumbnail || "";
    creators.push({
      channelId: v.channelId || "",
      channelTitle: v.channelTitle || "Criador",
      avatar,
      isLive: Boolean(v.isLive || v.duration === "AO VIVO"),
      verified: Boolean(v.verified),
      latestVideo: v,
    });
  }

  return creators.slice(0, CREATORS_MAX_COUNT);
}

// Formata tempo restante para a próxima atualização de 10 minutos
function formatCountdown(ms) {
  const totalSec = Math.max(0, Math.floor(ms / 1000));
  const mins = Math.floor(totalSec / 60);
  const secs = totalSec % 60;
  return `${String(mins).padStart(2, "0")}:${String(secs).padStart(2, "0")}`;
}

// Barra de 30 círculos estilo Instagram Stories com atualização automática a cada 10 minutos
function CreatorsStoriesBar({
  creators = [],
  nextRefreshInMs = CREATORS_REFRESH_INTERVAL_MS,
  onSelectCreator,
}) {
  const scrollRef = useRef(null);

  if (!creators || creators.length === 0) return null;

  const scrollByAmount = (direction) => {
    if (!scrollRef.current) return;
    scrollRef.current.scrollBy({
      left: direction * 380,
      behavior: "smooth",
    });
  };

  return (
    <section
      className="creators-stories-section"
      style={{
        position: "relative",
        margin: "12px 0 18px 0",
        padding: "12px 0 14px 0",
        borderBottom: "1px solid rgba(255,255,255,0.08)",
      }}
      aria-label="30 Criadores em destaque"
    >
      <style>{`
        .creators-stories-track::-webkit-scrollbar {
          display: none;
        }
        .creator-story-item:hover .creator-story-ring {
          transform: scale(1.06);
        }
        .creator-story-ring {
          transition: transform 0.2s ease, box-shadow 0.2s ease;
        }
      `}</style>

      <div
        style={{
          display: "flex",
          alignItems: "center",
          justifyContent: "space-between",
          marginBottom: 10,
          padding: "0 4px",
        }}
      >
        <div style={{ display: "flex", alignItems: "center", gap: 8, flexWrap: "wrap" }}>
          <span
            style={{
              fontSize: 13,
              fontWeight: 600,
              color: "#f1f1f1",
              letterSpacing: 0.2,
            }}
          >
            Criadores em alta ({creators.length})
          </span>
          <span
            style={{
              fontSize: 11,
              color: "#aaaaaa",
              background: "rgba(255,255,255,0.07)",
              padding: "2px 8px",
              borderRadius: 999,
            }}
            title="Os criadores são renovados automaticamente a cada 10 minutos"
          >
            Atualiza em {formatCountdown(nextRefreshInMs)}
          </span>
        </div>

        <div style={{ display: "flex", gap: 6 }}>
          <button
            type="button"
            onClick={() => scrollByAmount(-1)}
            aria-label="Rolar para a esquerda"
            style={{
              width: 28,
              height: 28,
              borderRadius: "50%",
              border: "1px solid rgba(255,255,255,0.16)",
              background: "#212121",
              color: "#fff",
              display: "flex",
              alignItems: "center",
              justifyContent: "center",
              cursor: "pointer",
            }}
          >
            <ChevronLeft size={16} />
          </button>
          <button
            type="button"
            onClick={() => scrollByAmount(1)}
            aria-label="Rolar para a direita"
            style={{
              width: 28,
              height: 28,
              borderRadius: "50%",
              border: "1px solid rgba(255,255,255,0.16)",
              background: "#212121",
              color: "#fff",
              display: "flex",
              alignItems: "center",
              justifyContent: "center",
              cursor: "pointer",
            }}
          >
            <ChevronRight size={16} />
          </button>
        </div>
      </div>

      <div
        ref={scrollRef}
        className="creators-stories-track"
        style={{
          display: "flex",
          alignItems: "flex-start",
          gap: 16,
          overflowX: "auto",
          scrollbarWidth: "none",
          padding: "4px 4px 2px 4px",
        }}
      >
        {creators.map((creator, idx) => {
          const ringGradient = creator.isLive
            ? "linear-gradient(45deg, #ff0000, #ff4e45, #ff9900)"
            : "linear-gradient(45deg, #f09433 0%, #e6683c 25%, #dc2743 50%, #cc2366 75%, #bc1888 100%)";

          return (
            <button
              key={`${creator.channelId || creator.channelTitle}-${idx}`}
              type="button"
              className="creator-story-item"
              onClick={() => onSelectCreator(creator)}
              title={`${creator.channelTitle}${creator.isLive ? " (AO VIVO)" : ""}`}
              style={{
                background: "transparent",
                border: "none",
                padding: 0,
                cursor: "pointer",
                display: "flex",
                flexDirection: "column",
                alignItems: "center",
                gap: 6,
                width: 78,
                minWidth: 78,
                flexShrink: 0,
              }}
            >
              <div
                className="creator-story-ring"
                style={{
                  position: "relative",
                  width: 70,
                  height: 70,
                  borderRadius: "50%",
                  padding: 3,
                  background: ringGradient,
                  display: "flex",
                  alignItems: "center",
                  justifyContent: "center",
                  boxShadow: creator.isLive
                    ? "0 0 12px rgba(255, 78, 69, 0.45)"
                    : "none",
                }}
              >
                <div
                  style={{
                    width: "100%",
                    height: "100%",
                    borderRadius: "50%",
                    padding: 2,
                    background: "#0f0f0f",
                    display: "flex",
                    alignItems: "center",
                    justifyContent: "center",
                  }}
                >
                  <ChannelAvatar
                    src={creator.avatar}
                    name={creator.channelTitle}
                    size={60}
                    className="channel-avatar"
                  />
                </div>

                {creator.isLive && (
                  <span
                    style={{
                      position: "absolute",
                      bottom: -4,
                      left: "50%",
                      transform: "translateX(-50%)",
                      background: "#ff0000",
                      color: "#fff",
                      fontSize: 9,
                      fontWeight: 700,
                      padding: "1px 6px",
                      borderRadius: 4,
                      border: "2px solid #0f0f0f",
                      letterSpacing: 0.4,
                      whiteSpace: "nowrap",
                    }}
                  >
                    AO VIVO
                  </span>
                )}
              </div>

              <span
                style={{
                  fontSize: 12,
                  color: "#e0e0e0",
                  maxWidth: 76,
                  whiteSpace: "nowrap",
                  overflow: "hidden",
                  textOverflow: "ellipsis",
                  display: "flex",
                  alignItems: "center",
                  gap: 2,
                  marginTop: creator.isLive ? 2 : 0,
                }}
              >
                {creator.channelTitle}
                {creator.verified && (
                  <CheckCircle2 size={11} color="#aaaaaa" style={{ flexShrink: 0 }} />
                )}
              </span>
            </button>
          );
        })}
      </div>
    </section>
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

// Queries de busca no youtube.com.br para gerar comerciais aleatórios em cada categoria
const CATEGORY_AD_QUERIES = {
  Tudo: "comercial propaganda brasil 2027 oficial",
  "Ao vivo": "comercial tv brasil ao vivo propaganda oficial",
  Música: "comercial musica show festival spotify brasil propaganda oficial",
  Jogos: "comercial games playstation xbox nintendo brasil propaganda oficial",
  Sertanejo: "comercial show sertanejo cerveja agro brasil propaganda oficial",
  Podcasts: "comercial podcast fone microfone estudio brasil propaganda oficial",
  Notícias: "comercial jornal banco seguradora brasil propaganda oficial",
  Futebol: "comercial futebol chuteira bet brasil propaganda oficial",
  Programação: "comercial notebook curso tecnologia dev brasil propaganda oficial",
  Mixes: "comercial caixa de som fone audio brasil propaganda oficial",
  Filmes: "comercial cinema streaming trailer oficial brasil",
  Esportes: "comercial esporte tenis academia corrida brasil propaganda oficial",
  Tecnologia: "comercial smartphone samsung apple ia brasil propaganda oficial",
  "Enviados recentemente": "comercial lancamento brasil 2027 propaganda oficial",
  Assistidos: "comercial marcas famosas brasil propaganda oficial",
  "Novidades para você": "comercial novidades ofertas brasil 2027 propaganda oficial",
};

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
    category: "Tudo",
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
    category: "Novidades para você",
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
    category: "Filmes",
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

function YouTubeLogo() {
  return (
    <svg
      className="logo-svg"
      viewBox="0 0 90 20"
      xmlns="http://www.w3.org/2000/svg"
      aria-label="YouTube"
    >
      <path
        d="M27.9727 3.12324C27.6435 1.89323 26.6768 0.926623 25.4468 0.597366C23.2197 2.24288e-07 14.285 0 14.285 0C14.285 0 5.35042 2.24288e-07 3.12323 0.597366C1.89323 0.926623 0.926623 1.89323 0.597366 3.12324C2.24288e-07 5.35042 0 10 0 10C0 10 2.24288e-07 14.6496 0.597366 16.8768C0.926623 18.1068 1.89323 19.0734 3.12323 19.4026C5.35042 20 14.285 20 14.285 20C14.285 20 23.2197 20 25.4468 19.4026C26.6768 19.0734 27.6435 18.1068 27.9727 16.8768C28.5701 14.6496 28.5701 10 28.5701 10C28.5701 10 28.5677 5.35042 27.9727 3.12324Z"
        fill="#FF0000"
      />
      <path
        d="M11.4253 14.2854L18.8477 10.0004L11.4253 5.71533V14.2854Z"
        fill="white"
      />
      <g fill="#FFFFFF">
        <path d="M34.6024 13.0036L31.3945 1.41846H34.1932L35.3174 6.6701C35.6043 7.96361 35.8136 9.06662 35.95 9.97913H36.0323C36.1264 9.32532 36.3381 8.22937 36.665 6.68892L37.8291 1.41846H40.6278L37.3799 13.0036V18.561H34.6001V13.0036H34.6024Z" />
        <path d="M41.4697 18.1937C40.9053 17.8127 40.5031 17.22 40.2632 16.4157C40.0257 15.6114 39.9058 14.5437 39.9058 13.2078V11.3898C39.9058 10.0422 40.0422 8.95805 40.315 8.14196C40.5878 7.32588 41.0135 6.72851 41.592 6.35457C42.1706 5.98063 42.9302 5.79248 43.871 5.79248C44.7976 5.79248 45.5384 5.98298 46.0981 6.36398C46.6555 6.74497 47.0647 7.34234 47.3234 8.15137C47.5821 8.96275 47.7115 10.0422 47.7115 11.3898V13.2078C47.7115 14.5437 47.5845 15.6161 47.3329 16.4251C47.0812 17.2365 46.672 17.8292 46.1075 18.2031C45.5431 18.5771 44.7764 18.7652 43.8098 18.7652C42.8126 18.7675 42.0342 18.5747 41.4697 18.1937ZM44.6353 16.2323C44.7905 15.8231 44.8705 15.1575 44.8705 14.2309V10.3292C44.8705 9.43077 44.7929 8.77225 44.6353 8.35833C44.4777 7.94206 44.2026 7.7351 43.8074 7.7351C43.4265 7.7351 43.156 7.94206 43.0008 8.35833C42.8432 8.77461 42.7656 9.43077 42.7656 10.3292V14.2309C42.7656 15.1575 42.8408 15.8254 42.9914 16.2323C43.1419 16.6415 43.4123 16.8461 43.8074 16.8461C44.2026 16.8461 44.4777 16.6415 44.6353 16.2323Z" />
        <path d="M56.8154 18.5634H54.6094L54.3648 17.03H54.3037C53.7039 18.1871 52.8055 18.7656 51.6061 18.7656C50.7759 18.7656 50.1621 18.4928 49.767 17.9496C49.3719 17.4039 49.1743 16.5526 49.1743 15.3955V6.03751H51.9942V15.2308C51.9942 15.7906 52.0553 16.188 52.1776 16.4256C52.2999 16.6631 52.5045 16.783 52.7914 16.783C53.036 16.783 53.2712 16.7078 53.497 16.5573C53.7228 16.4067 53.8874 16.2162 53.9979 15.9858V6.03516H56.8154V18.5634Z" />
        <path d="M64.4755 3.68758H61.6768V18.5629H58.9181V3.68758H56.1194V1.42041H64.4755V3.68758Z" />
        <path d="M71.3133 18.5634H69.1073L68.8627 17.03H68.8016C68.2018 18.1871 67.3033 18.7656 66.104 18.7656C65.2738 18.7656 64.66 18.4928 64.2649 17.9496C63.8698 17.4039 63.6722 16.5526 63.6722 15.3955V6.03751H66.4921V15.2308C66.4921 15.7906 66.5532 16.188 66.6755 16.4256C66.7978 16.6631 67.0024 16.783 67.2893 16.783C67.5339 16.783 67.769 16.7078 67.9948 16.5573C68.2206 16.4067 68.3853 16.2162 68.4958 15.9858V6.03516H71.3133V18.5634Z" />
        <path d="M80.609 8.0387C80.4373 7.24849 80.1621 6.67699 79.7812 6.32186C79.4002 5.96674 78.8757 5.79035 78.2078 5.79035C77.6904 5.79035 77.2059 5.93616 76.7567 6.23014C76.3075 6.52412 75.9594 6.90747 75.7148 7.38489H75.6937V0.785645H72.9773V18.5608H75.3056L75.5925 17.3755H75.6537C75.8724 17.7988 76.1993 18.1304 76.6344 18.3774C77.0695 18.622 77.554 18.7443 78.0855 18.7443C79.038 18.7443 79.7412 18.3045 80.1904 17.4272C80.6396 16.5476 80.8653 15.1765 80.8653 13.3092V11.3266C80.8653 9.92722 80.7783 8.82892 80.609 8.0387ZM78.0243 13.1492C78.0243 14.0617 77.9867 14.7767 77.9114 15.2941C77.8362 15.8115 77.7115 16.1808 77.5328 16.3971C77.3564 16.6158 77.1165 16.724 76.8178 16.724C76.585 16.724 76.371 16.6699 76.1734 16.5594C75.9759 16.4512 75.816 16.2866 75.6937 16.0702V8.96062C75.7877 8.6196 75.9524 8.34209 76.1852 8.12337C76.4157 7.90465 76.6697 7.79646 76.9401 7.79646C77.2271 7.79646 77.4481 7.90935 77.6034 8.13278C77.7609 8.35855 77.8691 8.73485 77.9303 9.26636C77.9914 9.79787 78.022 10.5528 78.022 11.5335V13.1492H80.609Z" />
        <path d="M84.8657 13.8712C84.8657 14.6755 84.8892 15.2776 84.9363 15.6798C84.9833 16.0819 85.0821 16.3736 85.2326 16.5594C85.3831 16.7428 85.6136 16.8345 85.9264 16.8345C86.3474 16.8345 86.639 16.6699 86.7942 16.343C86.9518 16.0161 87.0365 15.4705 87.0506 14.7085L89.4824 14.8519C89.4965 14.9601 89.5035 15.1106 89.5035 15.3011C89.5035 16.4582 89.186 17.3237 88.5534 17.8952C87.9208 18.4667 87.0247 18.7536 85.8676 18.7536C84.4777 18.7536 83.504 18.3185 82.9466 17.446C82.3869 16.5735 82.1094 15.2259 82.1094 13.4008V11.2136C82.1094 9.33452 82.3987 7.96105 82.9772 7.09558C83.5558 6.2301 84.5459 5.79736 85.9499 5.79736C86.9165 5.79736 87.6597 5.97375 88.1771 6.32888C88.6945 6.684 89.059 7.23433 89.2707 7.98457C89.4824 8.7348 89.5882 9.76961 89.5882 11.0913V13.2362H84.8657V13.8712ZM85.2232 7.96811C85.0797 8.14449 84.9857 8.43377 84.9363 8.83593C84.8892 9.2381 84.8657 9.84722 84.8657 10.6657V11.5641H86.9283V10.6657C86.9283 9.86133 86.9001 9.25221 86.846 8.83593C86.7919 8.41966 86.6931 8.12803 86.5496 7.95635C86.4062 7.78702 86.1851 7.7 85.8864 7.7C85.5854 7.70235 85.3643 7.79172 85.2232 7.96811Z" />
      </g>
    </svg>
  );
}

export default function App() {
  const [sidebarOpen, setSidebarOpen] = useState(true);
  const [searchTerm, setSearchTerm] = useState("");
  const [activeCategory, setActiveCategory] = useState("Tudo");
  const [videos, setVideos] = useState([]);
  const [selectedVideo, setSelectedVideo] = useState(null);
  const [loading, setLoading] = useState(true);
  const [usingDemo, setUsingDemo] = useState(false);
  const [errorMessage, setErrorMessage] = useState("");

  // Estado dos 30 círculos estilo Instagram (criadores atualizados a cada 10 minutos)
  const [creators, setCreators] = useState([]);
  const [nextRefreshInMs, setNextRefreshInMs] = useState(CREATORS_REFRESH_INTERVAL_MS);

  // Cache de comerciais por categoria vindos do youtube.com.br
  const [adPoolsByCategory, setAdPoolsByCategory] = useState({
    Tudo: DEMO_BR_ADS,
  });
  const adLoadingRef = useRef({});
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

  // Carrega e renova a lista de 30 criadores a cada 10 minutos (persistido em localStorage)
  async function loadRotatingCreators(forceRefresh = false) {
    const now = Date.now();

    if (!forceRefresh && typeof window !== "undefined") {
      try {
        const cachedRaw = window.localStorage.getItem(CREATORS_STORAGE_KEY);
        if (cachedRaw) {
          const cached = JSON.parse(cachedRaw);
          const age = now - (cached.updatedAt || 0);
          if (
            Array.isArray(cached.creators) &&
            cached.creators.length > 0 &&
            age < CREATORS_REFRESH_INTERVAL_MS
          ) {
            setCreators(cached.creators.slice(0, CREATORS_MAX_COUNT));
            setNextRefreshInMs(CREATORS_REFRESH_INTERVAL_MS - age);
            return;
          }
        }
      } catch {
        // Ignora erro de leitura no localStorage
      }
    }

    const baseIndex = Math.floor(now / CREATORS_REFRESH_INTERVAL_MS) % CREATORS_POOL_QUERIES.length;
    let combinedResults = [];
    let freshCreators = [];

    try {
      // Busca em até 3 queries distintas para garantir 30 criadores únicos
      for (let attempt = 0; attempt < 3 && freshCreators.length < CREATORS_MAX_COUNT; attempt++) {
        const query = CREATORS_POOL_QUERIES[(baseIndex + attempt) % CREATORS_POOL_QUERIES.length];
        const results = await searchVideos(query, 50);
        if (Array.isArray(results) && results.length > 0) {
          combinedResults = [...combinedResults, ...results];
          freshCreators = extractUniqueCreators(combinedResults);
        }
      }
    } catch {
      freshCreators = extractUniqueCreators(combinedResults);
    }

    if (freshCreators.length === 0) {
      freshCreators = extractUniqueCreators(videos.length > 0 ? videos : DEMO_VIDEOS);
    }

    // Embaralha para variar a ordem exibida
    const shuffled = [...freshCreators].sort(() => Math.random() - 0.5).slice(0, CREATORS_MAX_COUNT);

    setCreators(shuffled);
    setNextRefreshInMs(CREATORS_REFRESH_INTERVAL_MS);

    if (typeof window !== "undefined") {
      try {
        window.localStorage.setItem(
          CREATORS_STORAGE_KEY,
          JSON.stringify({ updatedAt: now, creators: shuffled })
        );
      } catch {
        // Ignora erro de quota no localStorage
      }
    }
  }

  // Inicializa os círculos de criadores e agenda renovação a cada 10 minutos
  useEffect(() => {
    loadRotatingCreators(false);

    const countdownInterval = setInterval(() => {
      setNextRefreshInMs((prev) => {
        if (prev <= 1000) {
          loadRotatingCreators(true);
          return CREATORS_REFRESH_INTERVAL_MS;
        }
        return prev - 1000;
      });
    }, 1000);

    return () => clearInterval(countdownInterval);
  }, []);

  // Garante que, se os vídeos carregarem antes da API de criadores, os círculos não fiquem vazios
  useEffect(() => {
    if (creators.length < CREATORS_MAX_COUNT && videos.length > 0) {
      setCreators((prev) =>
        extractUniqueCreators([...prev, ...videos])
      );
    }
  }, [videos, creators.length]);

  // Ao clicar em um círculo de criador, abre o vídeo/live dele ou pesquisa pelo canal
  function handleSelectCreator(creator) {
    if (!creator) return;
    if (creator.latestVideo && creator.latestVideo.id) {
      selectVideoWithAd(creator.latestVideo);
      return;
    }
    setActiveCategory("");
    setSearchTerm(creator.channelTitle);
    handleSearch(creator.channelTitle);
  }

  // Busca comerciais aleatórios do youtube.com.br para uma categoria específica
  async function loadBrazilianAds(category = "Tudo") {
    const targetCategory = CATEGORY_AD_QUERIES[category] ? category : "Tudo";

    if (adLoadingRef.current[targetCategory]) {
      return adPoolsByCategory[targetCategory] || DEMO_BR_ADS;
    }

    adLoadingRef.current[targetCategory] = true;
    const query = CATEGORY_AD_QUERIES[targetCategory] || CATEGORY_AD_QUERIES["Tudo"];

    try {
      const results = await searchVideos(query, 25);
      if (results && results.length > 0) {
        const formattedAds = results.map((item) => ({
          id: item.id,
          title: item.title,
          channelTitle: item.channelTitle || "Anunciante YouTube BR",
          channelId: item.channelId || "",
          channelThumbnail: getVideoChannelAvatar(item),
          category: targetCategory,
          duration: item.duration || "1:00",
          skipAfter: AD_SKIP_SECONDS,
          ctaText: "Acessar canal",
          ctaUrl: buildCamouflagedUrl(item.id),
        }));

        const shuffled = [...formattedAds].sort(() => Math.random() - 0.5);

        setAdPoolsByCategory((prev) => ({
          ...prev,
          [targetCategory]: shuffled,
        }));
        return shuffled;
      }
    } catch {
      // Fallback para lista demo se a API falhar ou estiver sem chave
    } finally {
      adLoadingRef.current[targetCategory] = false;
    }

    setAdPoolsByCategory((prev) => ({
      ...prev,
      [targetCategory]: prev[targetCategory] || DEMO_BR_ADS,
    }));
    return adPoolsByCategory[targetCategory] || DEMO_BR_ADS;
  }

  function pickRandomAd(category, excludeVideoId) {
    const targetCategory = CATEGORY_AD_QUERIES[category] ? category : "Tudo";
    const categoryPool = adPoolsByCategory[targetCategory];
    const fallbackPool = adPoolsByCategory["Tudo"] || DEMO_BR_ADS;
    const pool = categoryPool && categoryPool.length > 0 ? categoryPool : fallbackPool;

    const candidates = pool.filter((a) => a.id !== excludeVideoId);
    const source = candidates.length > 0 ? candidates : pool;
    const chosen = source[Math.floor(Math.random() * source.length)];
    return {
      ...chosen,
      category: chosen.category || targetCategory,
    };
  }

  async function startAdForVideo(video, categoryOverride) {
    const targetCategory = categoryOverride || activeCategory || "Tudo";
    if (!adPoolsByCategory[targetCategory] || adPoolsByCategory[targetCategory].length === 0) {
      loadBrazilianAds(targetCategory);
    }

    const chosenAd = pickRandomAd(targetCategory, video.id);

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
    startAdForVideo(video, activeCategory);
    window.scrollTo({ top: 0, behavior: "smooth" });
  }

  function skipAd() {
    setIsPlayingAd(false);
    setCurrentAd(null);
  }

  async function handleShareVideo(video) {
    if (!video) return;
    const shareUrl = buildCamouflagedUrl(video.id);
    const shareTitle = video.title || "YouTube Play";
    const shareText = `Assista "${shareTitle}" no YouTube Play`;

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
      startAdForVideo(found, activeCategory);
    }

    window.addEventListener("popstate", handlePopState);
    return () => window.removeEventListener("popstate", handlePopState);
  }, [videos, adPoolsByCategory, activeCategory]);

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
          startAdForVideo(videoToOpen, "Tudo");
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
          startAdForVideo(videoToOpen, "Tudo");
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
      loadBrazilianAds("Tudo");
      loadInitialVideos();
      return;
    }

    if (cleanQuery === "Ao vivo" || cleanQuery === "TV ao vivo Brasil") {
      loadBrazilianAds("Ao vivo");
      loadLiveStreams(cleanQuery === "TV ao vivo Brasil" ? "noticias tv ao vivo" : "");
      return;
    }

    if (CATEGORY_AD_QUERIES[cleanQuery]) {
      loadBrazilianAds(cleanQuery);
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
    loadBrazilianAds("Tudo");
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
      <style>{`
        .yt-official-live-chat {
          display: flex;
          flex-direction: column;
          height: 620px;
          min-height: 500px;
          max-height: calc(100vh - 110px);
          border-radius: 12px;
          overflow: hidden;
          border: 1px solid rgba(255, 255, 255, 0.14);
          background: #0f0f0f;
        }
        .yt-official-live-chat .live-chat-header {
          flex-shrink: 0;
          height: 48px;
          display: flex;
          align-items: center;
          justify-content: space-between;
          padding: 0 14px;
          border-bottom: 1px solid rgba(255, 255, 255, 0.12);
          background: #181818;
        }
        .yt-official-live-chat iframe {
          flex: 1 1 auto;
          width: 100%;
          height: 100%;
          min-height: 0;
          border: 0;
          display: block;
          background: #0f0f0f;
        }
        @media (max-width: 768px) {
          .yt-official-live-chat {
            height: 500px;
            max-height: 72vh;
          }
        }
      `}</style>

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
          >
            <YouTubeLogo />
            <span className="logo-country">BR</span>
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
                <div style={{ marginTop: 8 }}>© 2027 Google LLC</div>
              </div>
            </>
          )}
        </aside>

        <main className={`content ${sidebarOpen ? "" : "sidebar-mini"}`}>
          {!selectedVideo && (
            <>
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

              {/* 30 círculos estilo Instagram com fotos de perfil dos criadores (atualiza a cada 10 minutos) */}
              <CreatorsStoriesBar
                creators={creators}
                nextRefreshInMs={nextRefreshInMs}
                onSelectCreator={handleSelectCreator}
              />
            </>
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
                                {currentAd.channelTitle} • {currentAd.category || activeCategory} • {adDurationCountdown}s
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
                    <div className="live-chat-box yt-official-live-chat">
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