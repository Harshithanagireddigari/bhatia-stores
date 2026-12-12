import { NextRequest, NextResponse } from "next/server";
import fs from "node:fs";
import path from "node:path";
import { v4 as uuidv4 } from "uuid";
import { getSessionUser } from "@/lib/auth";
import { isRateLimited } from "@/lib/rate-limit";

const SAFE_IMAGE_MIME_TO_EXT: Record<string, string> = {
  "image/jpeg": "jpg",
  "image/jpg": "jpg",
  "image/png": "png",
  "image/webp": "webp",
  "image/gif": "gif",
  "image/avif": "avif",
};

const SAFE_VIDEO_MIME_TO_EXT: Record<string, string> = {
  "video/mp4": "mp4",
  "video/webm": "webm",
  "video/quicktime": "mov",
};

function hasValidMagicBytes(buffer: Buffer, mimeType: string): boolean {
  if (buffer.length < 12) return false;

  // Reject HTML / PHP / JS / SVG polyglots masquerading as media
  const headText = buffer.subarray(0, Math.min(buffer.length, 4096)).toString("utf8").toLowerCase();
  if (
    headText.includes("<script") ||
    headText.includes("<?php") ||
    headText.includes("<!doctype html") ||
    headText.includes("<html") ||
    headText.includes("<svg")
  ) {
    return false;
  }

  switch (mimeType) {
    case "image/jpeg":
    case "image/jpg":
      return buffer[0] === 0xff && buffer[1] === 0xd8 && buffer[2] === 0xff;
    case "image/png":
      return (
        buffer[0] === 0x89 &&
        buffer[1] === 0x50 &&
        buffer[2] === 0x4e &&
        buffer[3] === 0x47 &&
        buffer[4] === 0x0d &&
        buffer[5] === 0x0a &&
        buffer[6] === 0x1a &&
        buffer[7] === 0x0a
      );
    case "image/gif":
      return buffer.subarray(0, 4).toString("ascii") === "GIF8";
    case "image/webp":
      return (
        buffer.subarray(0, 4).toString("ascii") === "RIFF" &&
        buffer.subarray(8, 12).toString("ascii") === "WEBP"
      );
    case "image/avif":
    case "video/mp4":
    case "video/quicktime":
      return buffer.subarray(4, 8).toString("ascii") === "ftyp";
    case "video/webm":
      return (
        buffer[0] === 0x1a &&
        buffer[1] === 0x45 &&
        buffer[2] === 0xdf &&
        buffer[3] === 0xa3
      );
    default:
      return false;
  }
}

export async function POST(req: NextRequest) {
  try {
    const user = await getSessionUser();
    if (!user || user.role !== "admin") {
      return NextResponse.json({ error: "Unauthorized" }, { status: 403 });
    }

    if (await isRateLimited(req, "upload", 20, 15 * 60_000)) {
      return NextResponse.json({ error: "Too many upload requests. Please try again later." }, { status: 429 });
    }

    const data = await req.formData();
    const file = data.get("file") as File;
    const rawAssetType = String(data.get("assetType") || "general");
    const assetType = rawAssetType.replace(/[^a-zA-Z0-9_-]/g, "").slice(0, 32) || "general";

    if (!file) {
      return NextResponse.json({ error: "No file provided for upload" }, { status: 400 });
    }

    const imageExt = SAFE_IMAGE_MIME_TO_EXT[file.type];
    const videoExt = SAFE_VIDEO_MIME_TO_EXT[file.type];
    const isImage = Boolean(imageExt);
    const isVideo = Boolean(videoExt);

    if (!isImage && !isVideo) {
      return NextResponse.json(
        { error: "Please upload a valid image (JPG, PNG, WebP, GIF, AVIF) or video file (MP4, WebM, MOV)" },
        { status: 400 }
      );
    }

    const maxBytes = isVideo ? 50 * 1024 * 1024 : 10 * 1024 * 1024;
    if (file.size > maxBytes) {
      return NextResponse.json(
        { error: isVideo ? "Video file must be smaller than 50MB" : "Image file must be smaller than 10MB" },
        { status: 400 }
      );
    }

    const bytes = await file.arrayBuffer();
    const buffer = Buffer.from(bytes);

    if (!hasValidMagicBytes(buffer, file.type)) {
      return NextResponse.json(
        { error: "File signature does not match declared media type. Malicious file upload blocked." },
        { status: 400 }
      );
    }

    // 1. If Cloudinary is configured, prioritize CDN upload for high performance
    if (process.env.CLOUDINARY_CLOUD_NAME && process.env.CLOUDINARY_API_KEY && process.env.CLOUDINARY_API_SECRET) {
      try {
        const { default: cloudinary } = await import("@/lib/cloudinary");
        const uploadResult = await new Promise<{ secure_url: string; public_id: string }>((resolve, reject) => {
          const stream = cloudinary.uploader.upload_stream(
            {
              folder: `bhatia-stores/${assetType}`,
              resource_type: isVideo ? "video" : "image",
              transformation: isVideo ? undefined : [{ quality: "auto:good", fetch_format: "auto" }],
            },
            (error, result) => {
              if (error || !result) reject(error || new Error("Cloudinary upload failed"));
              else resolve(result);
            }
          );
          stream.end(buffer);
        });

        return NextResponse.json({
          imageUrl: uploadResult.secure_url,
          imagePublicId: uploadResult.public_id,
          mediaType: isVideo ? "video" : "image",
        });
      } catch (cloudErr) {
        console.warn("Cloudinary upload error, checking filesystem / fallback:", cloudErr);
      }
    }

    // 2. Local filesystem storage fallback for local development
    try {
      const uploadDir = path.join(process.cwd(), "public", "uploads");
      if (!fs.existsSync(uploadDir)) {
        fs.mkdirSync(uploadDir, { recursive: true });
      }
      const ext = imageExt || videoExt || "jpg";
      const fileName = `${assetType}-${uuidv4()}.${ext}`;
      const filePath = path.join(uploadDir, fileName);

      await fs.promises.writeFile(filePath, buffer);
      const imageUrl = `/uploads/${fileName}`;

      return NextResponse.json({
        imageUrl,
        imagePublicId: null,
        mediaType: isVideo ? "video" : "image",
      });
    } catch (fsErr) {
      console.warn("Local storage write failed (e.g. serverless read-only), using base64 fallback:", fsErr);
    }

    // 3. Resilient fallback for serverless environments (read-only filesystem)
    const base64Data = buffer.toString("base64");
    const mime = file.type;
    const dataUrl = `data:${mime};base64,${base64Data}`;

    return NextResponse.json({
      imageUrl: dataUrl,
      imagePublicId: null,
      mediaType: isVideo ? "video" : "image",
    });
  } catch (error) {
    console.error("Upload handler error:", error);
    return NextResponse.json(
      { error: error instanceof Error ? error.message : "Media upload failed" },
      { status: 500 }
    );
  }
}
