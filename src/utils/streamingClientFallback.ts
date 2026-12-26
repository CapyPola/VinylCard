export interface ResolvedStreamingPayload {
  source?: string;
  title?: string;
  artist?: string;
  genre?: string;
  personnel?: string;
  originalLabel?: string;
  originalYear?: string;
  originalRegion?: string;
  reissueLabel?: string;
  reissueYear?: string;
  reissueRegion?: string;
  catalogNumber?: string;
  format?: string;
  notes?: string;
  coverArtCredit?: string;
  coverUrl?: string;
  tracklist?: string[];
}

interface ItunesRow {
  wrapperType?: string;
  collectionId?: number;
  collectionName?: string;
  artistName?: string;
  releaseDate?: string;
  primaryGenreName?: string;
  artworkUrl100?: string;
  copyright?: string;
  trackName?: string;
  trackNumber?: number;
  trackTimeMillis?: number;
}

function formatMs(ms?: number): string {
  if (typeof ms !== "number" || !Number.isFinite(ms) || ms <= 0) return "";
  const totalSec = Math.round(ms / 1000);
  const mins = Math.floor(totalSec / 60);
  const secs = totalSec % 60;
  return `${mins}:${String(secs).padStart(2, "0")}`;
}

function looksJapanese(text: string): boolean {
  return /[\u3040-\u30ff]/.test(text);
}

async function fetchJsonWithTimeout<T>(url: string, timeoutMs = 9000): Promise<T | null> {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);
  try {
    const resp = await fetch(url, { signal: controller.signal });
    if (!resp.ok) return null;
    return (await resp.json()) as T;
  } catch {
    return null;
  } finally {
    clearTimeout(timer);
  }
}

async function lookupItunesInBrowser(
  id: string,
  preferredCountry?: string
): Promise<ResolvedStreamingPayload | null> {
  const countries: Array<string | undefined> = [];
  const pushUnique = (c?: string) => {
    if (!countries.includes(c)) countries.push(c);
  };
  if (preferredCountry) pushUnique(preferredCountry.toLowerCase());
  pushUnique(undefined);
  pushUnique("jp");
  pushUnique("gb");

  let rows: ItunesRow[] | null = null;
  let matchedCountry = preferredCountry;

  for (const cc of countries) {
    const qs = new URLSearchParams({ id, entity: "song" });
    if (cc) qs.set("country", cc);
    const data = await fetchJsonWithTimeout<{ results?: ItunesRow[] }>(
      `https://itunes.apple.com/lookup?${qs.toString()}`
    );
    if (data?.results && data.results.length > 0) {
      rows = data.results;
      matchedCountry = cc || preferredCountry;
      break;
    }
  }

  if (!rows) return null;
  const album = rows.find((r) => r.wrapperType === "collection") ?? rows[0];
  if (!album) return null;

  const tracks = rows
    .filter((r) => r.wrapperType === "track" && r.trackName)
    .map((t) => {
      const dur = formatMs(t.trackTimeMillis);
      return `${t.trackNumber ? `${t.trackNumber}. ` : ""}${t.trackName}${dur ? ` - ${dur}` : ""}`;
    });

  const label = (album.copyright ?? "")
    .replace(/^℗\s*\d{4}\s*/i, "")
    .replace(/^©\s*\d{4}\s*/i, "")
    .split(",")[0]
    .trim();

  const cover = (album.artworkUrl100 ?? "").replace(/\/\d+x\d+bb\./, "/1200x1200bb.");
  const year = album.releaseDate ? album.releaseDate.slice(0, 4) : "";

  return {
    source: "apple_music",
    title: album.collectionName ?? "",
    artist: album.artistName ?? "",
    genre: album.primaryGenreName ?? "",
    personnel: album.artistName ?? "",
    originalLabel: label,
    originalYear: year,
    originalRegion: (preferredCountry || matchedCountry || "JP").toUpperCase(),
    reissueLabel: "",
    reissueYear: "",
    reissueRegion: "",
    catalogNumber: "",
    format: "Apple Music",
    notes: [
      year ? `${year}年发行` : "",
      tracks.length > 0 ? `共 ${tracks.length} 首曲目` : "",
      album.copyright || "",
    ]
      .filter(Boolean)
      .join(" · "),
    coverArtCredit: "",
    coverUrl: cover,
    tracklist: tracks,
  };
}

async function resolveSpotifyInBrowser(parsed: URL): Promise<ResolvedStreamingPayload | null> {
  const isPlaylist = /\/playlist\//i.test(parsed.pathname);
  const canonicalUrl = `${parsed.origin}${parsed.pathname}`;
  const oe = await fetchJsonWithTimeout<{ title?: string; thumbnail_url?: string }>(
    `https://open.spotify.com/oembed?url=${encodeURIComponent(canonicalUrl)}`
  );
  if (!oe?.title && !oe?.thumbnail_url) return null;

  const title = (oe.title ?? "").trim();
  const spotifyCover = (oe.thumbnail_url ?? "").replace(
    "ab67616d00001e02",
    "ab67616d0000b273"
  );

  let enriched: ResolvedStreamingPayload | null = null;
  if (!isPlaylist && title) {
    const candidates: Array<string | undefined> = [];
    const pushUnique = (c?: string) => {
      if (!candidates.includes(c)) candidates.push(c);
    };
    if (looksJapanese(title)) pushUnique("jp");
    pushUnique(undefined);
    pushUnique("jp");
    pushUnique("gb");

    for (const cc of candidates) {
      const qs = new URLSearchParams({ term: title, entity: "album", limit: "5" });
      if (cc) qs.set("country", cc);
      const searchRes = await fetchJsonWithTimeout<{ results?: ItunesRow[] }>(
        `https://itunes.apple.com/search?${qs.toString()}`
      );
      const items = searchRes?.results ?? [];
      if (items.length === 0) continue;
      const lowerTitle = title.toLowerCase();
      const match =
        items.find((i) => (i.collectionName ?? "").toLowerCase().includes(lowerTitle)) ??
        items[0];
      if (match?.collectionId) {
        enriched = await lookupItunesInBrowser(String(match.collectionId), cc);
        if (enriched) break;
      }
    }
  }

  return {
    source: "spotify",
    title: title || enriched?.title || "",
    artist: enriched?.artist || "",
    genre: isPlaylist ? "Playlist" : enriched?.genre || "",
    personnel: enriched?.personnel || enriched?.artist || "",
    originalLabel: isPlaylist ? "Spotify Playlist" : enriched?.originalLabel || "",
    originalYear: enriched?.originalYear || "",
    originalRegion: enriched?.originalRegion || "JP",
    reissueLabel: "",
    reissueYear: "",
    reissueRegion: "",
    catalogNumber: "",
    format: isPlaylist ? "Spotify 播放列表" : "Spotify",
    notes: enriched?.notes || (isPlaylist ? "Spotify 播放列表" : ""),
    coverArtCredit: "",
    coverUrl: enriched?.coverUrl || spotifyCover,
    tracklist: enriched?.tracklist ?? [],
  };
}

export async function resolveStreamingUrlInBrowser(
  rawUrl: string
): Promise<ResolvedStreamingPayload | null> {
  let parsed: URL;
  try {
    parsed = new URL(rawUrl);
  } catch {
    return null;
  }
  const host = parsed.hostname.toLowerCase();

  if (host.includes("music.apple.com") || host.includes("itunes.apple.com")) {
    if (/\/playlist\//i.test(parsed.pathname)) return null;
    const countryMatch = parsed.pathname.match(/^\/([a-z]{2})\//i);
    const country = countryMatch ? countryMatch[1].toLowerCase() : undefined;
    const pathIdMatch = parsed.pathname.match(/\/(?:id)?(\d{6,})(?:\/|$)/);
    const queryIdMatch = parsed.search.match(/[?&](?:i|id)=(\d{6,})/);
    const albumId = pathIdMatch?.[1] || queryIdMatch?.[1];
    if (!albumId) return null;
    return await lookupItunesInBrowser(albumId, country);
  }

  if (host.includes("open.spotify.com")) {
    return await resolveSpotifyInBrowser(parsed);
  }

  return null;
}

export async function resolveStreamingUrlWithFallback(
  rawUrl: string
): Promise<{ ok: true; data: ResolvedStreamingPayload } | { ok: false; error: string }> {
  const extracted = rawUrl.match(/https?:\/\/[^\s"'<>]+/i)?.[0] ?? rawUrl.trim();
  let serverErr = "链接解析失败";
  let shouldTryBrowser = false;

  try {
    const resp = await fetch("/api/resolve-url", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ url: extracted }),
    });
    const data = (await resp.json().catch(() => ({}))) as ResolvedStreamingPayload & {
      error?: string;
      code?: string;
    };
    if (resp.ok) {
      return { ok: true, data };
    }
    serverErr = data.error || serverErr;
    shouldTryBrowser =
      /music\.apple\.com|itunes\.apple\.com|open\.spotify\.com/i.test(extracted);
  } catch {
    shouldTryBrowser =
      /music\.apple\.com|itunes\.apple\.com|open\.spotify\.com/i.test(extracted);
  }

  if (shouldTryBrowser) {
    const browserData = await resolveStreamingUrlInBrowser(extracted);
    if (browserData && (browserData.title || browserData.coverUrl)) {
      return { ok: true, data: browserData };
    }
  }

  return { ok: false, error: serverErr };
}
