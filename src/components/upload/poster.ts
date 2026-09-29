/**
 * Grabs a still from a video the moment before anything is uploaded, so a
 * video shows up in the gallery as a picture rather than a black rectangle.
 *
 * Doing this in the browser means no transcoding service has to exist before
 * a parent can save their first video. If one is added later (Mux, Cloudflare
 * Stream), it replaces this quietly — the Media row already has somewhere to
 * put a better thumbnail.
 */
export async function capturePoster(file: File): Promise<{ poster: Blob | null; durationMs: number | null; width: number | null; height: number | null }> {
  const url = URL.createObjectURL(file);

  try {
    const video = document.createElement("video");
    video.preload = "metadata";
    video.muted = true;
    video.playsInline = true;
    video.src = url;

    await once(video, "loadedmetadata", 8000);

    const durationMs = Number.isFinite(video.duration) ? Math.round(video.duration * 1000) : null;
    const width = video.videoWidth || null;
    const height = video.videoHeight || null;

    // A frame a moment in, because the very first frame is often black.
    video.currentTime = Math.min(0.5, (video.duration || 1) / 4);
    await once(video, "seeked", 8000);

    const canvas = document.createElement("canvas");
    canvas.width = width ?? 640;
    canvas.height = height ?? 360;
    const context = canvas.getContext("2d");
    if (!context) return { poster: null, durationMs, width, height };

    context.drawImage(video, 0, 0, canvas.width, canvas.height);
    const poster = await new Promise<Blob | null>((resolve) => canvas.toBlob(resolve, "image/jpeg", 0.8));

    return { poster, durationMs, width, height };
  } catch {
    // A poster is a nicety. Never let it stop the upload.
    return { poster: null, durationMs: null, width: null, height: null };
  } finally {
    URL.revokeObjectURL(url);
  }
}

/** Reads an audio file's duration, for the player's timeline. */
export async function audioDuration(file: File): Promise<number | null> {
  const url = URL.createObjectURL(file);
  try {
    const audio = document.createElement("audio");
    audio.preload = "metadata";
    audio.src = url;
    await once(audio, "loadedmetadata", 8000);
    return Number.isFinite(audio.duration) ? Math.round(audio.duration * 1000) : null;
  } catch {
    return null;
  } finally {
    URL.revokeObjectURL(url);
  }
}

function once(element: HTMLMediaElement, event: string, timeoutMs: number): Promise<void> {
  return new Promise((resolve, reject) => {
    const timer = setTimeout(() => {
      cleanup();
      reject(new Error(`Timed out waiting for ${event}`));
    }, timeoutMs);

    const onEvent = () => {
      cleanup();
      resolve();
    };
    const onError = () => {
      cleanup();
      reject(new Error("Media failed to load"));
    };
    const cleanup = () => {
      clearTimeout(timer);
      element.removeEventListener(event, onEvent);
      element.removeEventListener("error", onError);
    };

    element.addEventListener(event, onEvent, { once: true });
    element.addEventListener("error", onError, { once: true });
  });
}
