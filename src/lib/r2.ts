import { S3Client, PutObjectCommand } from "@aws-sdk/client-s3";

// Cloudflare R2 — S3-compatible storage for devotee photo uploads (Prasna +
// Tripti). Replaced Supabase Storage (Nov 2026) after repeated public photo
// views drove Supabase's "Cached Egress" quota over its free-tier limit and
// got the whole project restricted. R2 has zero egress fees on every tier,
// which removes that cost entirely. Historical photos uploaded before this
// switch remain on the old Supabase project and are migrated separately.
function getR2Client() {
  const accountId = import.meta.env.R2_ACCOUNT_ID;
  const accessKeyId = import.meta.env.R2_ACCESS_KEY_ID;
  const secretAccessKey = import.meta.env.R2_SECRET_ACCESS_KEY;
  if (!accountId || !accessKeyId || !secretAccessKey) {
    throw new Error("R2 is not configured (missing R2_ACCOUNT_ID/R2_ACCESS_KEY_ID/R2_SECRET_ACCESS_KEY)");
  }
  return new S3Client({
    region: "auto",
    endpoint: `https://${accountId}.r2.cloudflarestorage.com`,
    credentials: { accessKeyId, secretAccessKey },
  });
}

// path example: "prasna/{contactId}/{timestamp}-{random}.jpeg"
// Returns the public URL the file is reachable at.
export async function uploadToR2(path: string, body: Buffer, contentType: string): Promise<string> {
  const bucket = import.meta.env.R2_BUCKET_NAME;
  const publicBase = import.meta.env.R2_PUBLIC_URL_BASE;
  if (!bucket || !publicBase) {
    throw new Error("R2 is not configured (missing R2_BUCKET_NAME/R2_PUBLIC_URL_BASE)");
  }
  const client = getR2Client();
  await client.send(
    new PutObjectCommand({ Bucket: bucket, Key: path, Body: body, ContentType: contentType })
  );
  return `${publicBase.replace(/\/$/, "")}/${path}`;
}
