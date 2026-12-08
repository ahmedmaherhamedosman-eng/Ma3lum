export type ExternalVideoProvider = "youtube" | "gdrive" | "vimeo";

export interface VideoEmbedInfo {
  provider: ExternalVideoProvider;
  embedUrl: string;
}

/**
 * Extracts a Google Drive file ID from common share/view/open/uc URLs.
 */
export function extractGoogleDriveFileId(url: string): string | null {
  const trimmed = url.trim();
  if (!trimmed) return null;

  const fileMatch = trimmed.match(/drive\.google\.com\/file\/d\/([a-zA-Z0-9_-]+)/i);
  if (fileMatch?.[1]) return fileMatch[1];

  const openMatch = trimmed.match(/drive\.google\.com\/(?:open|uc)\?[^#]*\bid=([a-zA-Z0-9_-]+)/i);
  if (openMatch?.[1]) return openMatch[1];

  const docsMatch = trimmed.match(/docs\.google\.com\/(?:document|spreadsheets|presentation)\/d\/([a-zA-Z0-9_-]+)/i);
  if (docsMatch?.[1]) return docsMatch[1];

  return null;
}

export function isGoogleDriveUrl(url: string): boolean {
  const trimmed = url.trim();
  if (!trimmed) return false;
  return /(?:drive|docs)\.google\.com\//i.test(trimmed);
}

/** Accepts public HTTP(S) links pasted from Drive or any other file host. */
export function isExternalHttpUrl(url: string): boolean {
  try {
    const parsed = new URL(url.trim());
    return parsed.protocol === "https:" || parsed.protocol === "http:";
  } catch {
    return false;
  }
}

/**
 * Returns an iframe-embeddable Google Drive / Docs preview URL.
 */
export function getGoogleDriveEmbedUrl(url: string): string | null {
  const trimmed = url.trim();
  if (!trimmed) return null;

  const docsMatch = trimmed.match(
    /docs\.google\.com\/(document|spreadsheets|presentation)\/d\/([a-zA-Z0-9_-]+)/i
  );
  if (docsMatch) {
    return `https://docs.google.com/${docsMatch[1].toLowerCase()}/d/${docsMatch[2]}/preview`;
  }

  const fileId = extractGoogleDriveFileId(trimmed);
  if (fileId) {
    return `https://drive.google.com/file/d/${fileId}/preview`;
  }

  return null;
}

/**
 * Returns a direct download URL for a Google Drive file when possible.
 */
export function getGoogleDriveDownloadUrl(url: string): string | null {
  const fileId = extractGoogleDriveFileId(url);
  if (!fileId) return null;
  if (/docs\.google\.com\//i.test(url)) {
    return url.trim();
  }
  return `https://drive.google.com/uc?export=download&id=${fileId}`;
}

export function isYouTubeUrl(url: string): boolean {
  return /(?:youtu\.be\/|youtube\.com\/)/i.test(url.trim());
}

export function getYouTubeEmbedUrl(url: string): string | null {
  const m = url.trim().match(/(?:youtu\.be\/|youtube\.com\/(?:watch\?v=|embed\/|shorts\/))([\w-]+)/i);
  return m ? `https://www.youtube.com/embed/${m[1]}` : null;
}

export function getVimeoEmbedUrl(url: string): string | null {
  const m = url.trim().match(/vimeo\.com\/(?:video\/)?(\d+)/i);
  return m ? `https://player.vimeo.com/video/${m[1]}` : null;
}

/**
 * Resolves any YouTube, Google Drive, or Vimeo URL into an iframe embed descriptor.
 */
export function getVideoEmbedInfo(url: string | null | undefined): VideoEmbedInfo | null {
  if (!url) return null;
  const yt = getYouTubeEmbedUrl(url);
  if (yt) return { provider: "youtube", embedUrl: yt };

  const gdrive = getGoogleDriveEmbedUrl(url);
  if (gdrive) return { provider: "gdrive", embedUrl: gdrive };

  const vimeo = getVimeoEmbedUrl(url);
  if (vimeo) return { provider: "vimeo", embedUrl: vimeo };

  return null;
}
