/**
 * Private media is never addressed by its storage key. Every URL here points
 * at a route that checks the viewer's access first and only then streams the
 * bytes or redirects to a short-lived signed URL.
 */
export function mediaUrl(mediaId: string, variant: "original" | "thumb" = "original"): string {
  return `/api/media/${mediaId}${variant === "thumb" ? "?v=thumb" : ""}`;
}

export function babyAvatarUrl(babyId: string): string {
  return `/api/babies/${babyId}/avatar`;
}

export function personAvatarUrl(personId: string): string {
  return `/api/people/${personId}/avatar`;
}
