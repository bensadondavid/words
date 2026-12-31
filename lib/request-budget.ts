// Best effort per instance, not a distributed quota. Only trust the hosting provider's IP.
const buckets = new Map<string, { count: number; until: number }>();

export function withinBudget(key: string, limit: number, now = Date.now()) {
  let bucket = buckets.get(key);
  if (!bucket || bucket.until <= now) {
    if (buckets.size >= 10000) buckets.delete(buckets.keys().next().value!);
    bucket = { count: 0, until: now + 60000 };
    buckets.set(key, bucket);
  }
  return ++bucket.count <= limit;
}
