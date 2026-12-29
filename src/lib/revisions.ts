export interface Version {
  number: number;
  videoUrl: string;
  note: string;
  createdAt: string | null;
  changesRequestedAt: string | null;
}

/** "v3" is version 3; anything unreadable counts as the first. */
export const versionNumber = (label: unknown) => Math.max(1, parseInt(String(label ?? "").replace(/\D/g, ""), 10) || 1);

/** A round is one version that got a request for changes. Beyond the limit it is an extra. */
export function rounds(versions: { changesRequestedAt: string | null }[], limit: number) {
  const used = versions.filter((v) => v.changesRequestedAt).length;
  return { used, limit, left: Math.max(0, limit - used), extra: Math.max(0, used - limit) };
}
