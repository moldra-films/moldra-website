import { GetObjectCommand, ListObjectsV2Command, PutObjectCommand } from "@aws-sdk/client-s3";
import { r2, bucketName } from "./r2Client";

/**
 * Storage for data that must never be public (finance, coupons, accounts, backups).
 * The photo bucket is public, so set R2_PRIVATE_BUCKET_NAME to a bucket WITHOUT
 * public access. Until then this falls back to the photo bucket, so nothing breaks.
 */
export const privateBucket = process.env.R2_PRIVATE_BUCKET_NAME || bucketName;
const buckets = Array.from(new Set([privateBucket, bucketName])).filter(Boolean);

const isMissing = (err: any) => err?.name === "NoSuchKey" || err?.$metadata?.httpStatusCode === 404;

export async function putPrivate(key: string, body: string) {
  await r2.send(
    new PutObjectCommand({ Bucket: privateBucket, Key: key, Body: body, ContentType: "application/json" })
  );
}

/**
 * Returns the file contents, or null when it does not exist. Any other failure
 * throws, so callers never overwrite real data with defaults.
 * A file still only in the photo bucket is copied to the private one.
 */
export async function getPrivate(key: string): Promise<string | null> {
  for (const bucket of buckets) {
    try {
      const response = await r2.send(new GetObjectCommand({ Bucket: bucket, Key: key }));
      const text = await response.Body?.transformToString();
      if (!text) return null;
      if (bucket !== privateBucket) await putPrivate(key, text);
      return text;
    } catch (err) {
      if (!isMissing(err)) throw err;
    }
  }
  return null;
}

/** Lists files under a prefix, including older ones still in the photo bucket. */
export async function listPrivate(prefix: string) {
  const found = new Map<string, { key: string; size: number; lastModified?: Date }>();
  for (const bucket of buckets) {
    const res = await r2.send(new ListObjectsV2Command({ Bucket: bucket, Prefix: prefix }));
    for (const item of res.Contents || []) {
      if (item.Key && !found.has(item.Key)) {
        found.set(item.Key, { key: item.Key, size: item.Size || 0, lastModified: item.LastModified });
      }
    }
  }
  return Array.from(found.values());
}
