export function getLessonVideoPath(value: string | null | undefined): string | null {
  if (!value) return null;

  const marker = "/lesson-videos/";
  const markerIndex = value.indexOf(marker);
  let path: string;

  if (markerIndex >= 0) {
    const encodedPath = value.slice(markerIndex + marker.length).split(/[?#]/, 1)[0];
    try {
      path = decodeURIComponent(encodedPath);
    } catch {
      return null;
    }
  } else {
    if (/^[a-z][a-z\d+.-]*:/i.test(value) || value.startsWith("/")) return null;
    path = value;
  }

  if (!path || path.split(/[\\/]/).some((part) => part === "..")) return null;
  return path;
}
