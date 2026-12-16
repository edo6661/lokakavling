import { randomUUID } from "node:crypto";
import {
  DeleteObjectCommand,
  DeleteObjectsCommand,
  GetObjectCommand,
  ListObjectsV2Command,
  PutObjectCommand,
  S3Client,
} from "@aws-sdk/client-s3";
import { env } from "../../config/env.js";
import { getR2Endpoint } from "./r2Config.js";

export const R2_AUTH_FILE_PREFIX = "/api/v1/files/r2/";

export function extractR2ObjectKey(url: string): string | null {
  const trimmed = url.trim();
  if (trimmed.startsWith(R2_AUTH_FILE_PREFIX)) {
    const key = trimmed.slice(R2_AUTH_FILE_PREFIX.length);
    return key.length > 0 ? key : null;
  }

  // legacy public URL, kept so old rows can still be deleted
  const base = env.R2_PUBLIC_BASE_URL?.replace(/\/$/, "");
  if (!base) return null;
  const prefix = `${base}/`;
  if (!trimmed.startsWith(prefix)) return null;
  const key = trimmed.slice(prefix.length);
  return key.length > 0 ? key : null;
}

export function isR2StorageUrl(url: string): boolean {
  return extractR2ObjectKey(url) !== null;
}

export function toR2AuthFileUrl(objectKey: string): string {
  return `${R2_AUTH_FILE_PREFIX}${objectKey.replace(/^\/+/, "")}`;
}

export class R2StorageService {
  private readonly client: S3Client;

  constructor() {
    this.client = new S3Client({
      region: "auto",
      endpoint: getR2Endpoint(),
      credentials: {
        accessKeyId: env.R2_ACCESS_KEY_ID!,
        secretAccessKey: env.R2_SECRET_ACCESS_KEY!,
      },
    });
  }

  async upload(
    buffer: Buffer,
    folder: string,
    options: { contentType: string; extension: string },
  ): Promise<string> {
    const key = `${folder.replace(/\/$/, "")}/${randomUUID()}${options.extension}`;
    await this.client.send(
      new PutObjectCommand({
        Bucket: env.R2_BUCKET_NAME!,
        Key: key,
        Body: buffer,
        ContentType: options.contentType,
      }),
    );

    // browser never receives a public bucket URL; files stay behind JWT
    return toR2AuthFileUrl(key);
  }

  async getObject(
    objectKey: string,
  ): Promise<{ body: Buffer; contentType?: string } | null> {
    try {
      const result = await this.client.send(
        new GetObjectCommand({
          Bucket: env.R2_BUCKET_NAME!,
          Key: objectKey,
        }),
      );
      if (!result.Body) return null;
      const bytes = await result.Body.transformToByteArray();
      return {
        body: Buffer.from(bytes),
        contentType: result.ContentType,
      };
    } catch (error) {
      const name = (error as { name?: string }).name;
      if (name === "NoSuchKey" || name === "NotFound") return null;
      throw error;
    }
  }

  async deleteByUrl(url: string): Promise<void> {
    const key = extractR2ObjectKey(url);
    if (!key) return;

    await this.client.send(
      new DeleteObjectCommand({
        Bucket: env.R2_BUCKET_NAME!,
        Key: key,
      }),
    );
  }

  async deletePrefix(prefix: string): Promise<number> {
    let deleted = 0;
    let continuationToken: string | undefined;

    do {
      const listed = await this.client.send(
        new ListObjectsV2Command({
          Bucket: env.R2_BUCKET_NAME!,
          Prefix: prefix,
          ContinuationToken: continuationToken,
        }),
      );

      const keys = (listed.Contents ?? [])
        .map((item) => item.Key)
        .filter((key): key is string => Boolean(key));

      if (keys.length > 0) {
        await this.client.send(
          new DeleteObjectsCommand({
            Bucket: env.R2_BUCKET_NAME!,
            Delete: {
              Objects: keys.map((Key) => ({ Key })),
              Quiet: true,
            },
          }),
        );
        deleted += keys.length;
      }

      continuationToken = listed.IsTruncated
        ? listed.NextContinuationToken
        : undefined;
    } while (continuationToken);

    return deleted;
  }
}
