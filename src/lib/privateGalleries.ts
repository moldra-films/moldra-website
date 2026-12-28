import { DeleteObjectsCommand, GetObjectCommand, HeadObjectCommand, PutObjectCommand } from "@aws-sdk/client-s3";
import { getSignedUrl } from "@aws-sdk/s3-request-presigner";
import { r2 } from "./r2Client";

/**
 * Photos delivered by private link. They live only in the bucket WITHOUT public
 * access, so every address handed out is signed and expires. Unlike other private
 * data there is deliberately no fallback to the public photo bucket.
 */
const galleryBucket = process.env.R2_PRIVATE_BUCKET_NAME || "";

const LINK_SECONDS = 6 * 60 * 60;

export interface GalleryPhoto {
  id: string;
  name: string;
  key: string;
  thumbKey: string;
  size: number;
}

export interface GalleryRow {
  id: string;
  name: string;
  token: string;
  active: boolean;
  expires_at: string | null;
  photos: GalleryPhoto[];
  created_at: string;
}

function bucket() {
  if (!galleryBucket || galleryBucket === process.env.R2_BUCKET_NAME) {
    throw new Error("Armazenamento privado não configurado (R2_PRIVATE_BUCKET_NAME).");
  }
  return galleryBucket;
}

export const galleryPrefix = (galleryId: string) => `galerias/${galleryId}/`;

export const isOpen = (row: Pick<GalleryRow, "active" | "expires_at">) =>
  row.active && (!row.expires_at || new Date(row.expires_at).getTime() > Date.now());

export function signUpload(key: string, contentType: string) {
  return getSignedUrl(r2, new PutObjectCommand({ Bucket: bucket(), Key: key, ContentType: contentType }), {
    expiresIn: 3600,
  });
}

export function signView(key: string, downloadName?: string) {
  const command = new GetObjectCommand({
    Bucket: bucket(),
    Key: key,
    ...(downloadName
      ? { ResponseContentDisposition: `attachment; filename*=UTF-8''${encodeURIComponent(downloadName)}` }
      : {}),
  });
  return getSignedUrl(r2, command, { expiresIn: LINK_SECONDS });
}

export async function exists(key: string) {
  try {
    await r2.send(new HeadObjectCommand({ Bucket: bucket(), Key: key }));
    return true;
  } catch (err: any) {
    if (err?.$metadata?.httpStatusCode === 404 || err?.name === "NotFound") return false;
    throw err;
  }
}

export async function removeKeys(keys: string[]) {
  for (let i = 0; i < keys.length; i += 1000) {
    await r2.send(
      new DeleteObjectsCommand({
        Bucket: bucket(),
        Delete: { Objects: keys.slice(i, i + 1000).map((Key) => ({ Key })) },
      })
    );
  }
}
