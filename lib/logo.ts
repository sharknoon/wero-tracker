const logoCandidates = (hostname: string) => [
  // DuckDuckGo returns a 404 if no icon is found
  `https://icons.duckduckgo.com/ip3/${hostname}.ico`,
  // Google returns a 404 together with its generic globe icon if no icon is found
  `https://www.google.com/s2/favicons?domain=${hostname}&sz=64`,
];

type WithoutLogo<T> = T extends unknown
  ? Omit<T, "logoUrl" | "logoChecksum">
  : never;

export function withoutLogo<T extends object>(data: T): WithoutLogo<T> {
  // eslint-disable-next-line @typescript-eslint/no-unused-vars
  const { logoUrl, logoChecksum, ...rest } = data as T & {
    logoUrl?: unknown;
    logoChecksum?: unknown;
  };
  return rest as WithoutLogo<T>;
}

export async function resolveLogoUrl(website: string): Promise<string> {
  const candidates = logoCandidates(new URL(website).hostname);
  for (const url of candidates) {
    try {
      const response = await fetch(url, { method: "HEAD" });
      if (response.ok) return url;
    } catch {
      // try next candidate
    }
  }
  // Fall back to the Google globe icon
  return candidates[candidates.length - 1];
}
