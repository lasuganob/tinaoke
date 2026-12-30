// Search input has already been trimmed and normalized by searchQuerySchema.
const backingTrack = /\b(?:karaoke|instrumental|minus[\s\u2010-\u2014-]*(?:one|1))\b/i;

export function buildSongQuery(query: string): string {
  return backingTrack.test(query) ? query : query + " karaoke";
}
