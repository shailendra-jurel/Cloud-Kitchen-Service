import { NextRequest, NextResponse } from "next/server";
import { requireAdminOrManager, isErrorResponse } from "@/lib/rls-guards";
import { createServiceRoleClient } from "@/lib/supabaseServer";

const BUCKET = "item-images";
const MAX_SIZE = 5 * 1024 * 1024; // 5 MB
const ALLOWED_TYPES = ["image/jpeg", "image/png", "image/webp", "image/gif"];

/**
 * POST /api/admin/upload
 * Upload an image to Supabase Storage and save to item_images.
 *
 * FormData fields:
 *   file: File
 *   item_id: string (uuid)
 *   kitchen_id: string (uuid) — for auth check
 *   position?: string (int)
 */
export async function POST(request: NextRequest) {
  let formData: FormData;
  try {
    formData = await request.formData();
  } catch {
    return NextResponse.json({ error: "Invalid form data" }, { status: 400 });
  }

  const file = formData.get("file") as File | null;
  const itemId = formData.get("item_id") as string | null;
  const kitchenId = formData.get("kitchen_id") as string | null;
  const position = parseInt((formData.get("position") as string) || "0") || 0;

  if (!file || !itemId || !kitchenId) {
    return NextResponse.json(
      { error: "Missing file, item_id, or kitchen_id" },
      { status: 400 }
    );
  }

  // Validate file
  if (!ALLOWED_TYPES.includes(file.type)) {
    return NextResponse.json(
      { error: `Invalid file type. Allowed: ${ALLOWED_TYPES.join(", ")}` },
      { status: 400 }
    );
  }

  if (file.size > MAX_SIZE) {
    return NextResponse.json(
      { error: "File too large. Max 5 MB." },
      { status: 400 }
    );
  }

  // Auth check
  const guard = await requireAdminOrManager(kitchenId);
  if (isErrorResponse(guard)) return guard;

  const supabase = createServiceRoleClient();

  // Verify item exists and belongs to kitchen
  const { data: item, error: itemErr } = await supabase
    .from("items")
    .select("id")
    .eq("id", itemId)
    .eq("kitchen_id", kitchenId)
    .single();

  if (itemErr || !item) {
    return NextResponse.json({ error: "Item not found in this kitchen" }, { status: 404 });
  }

  // Generate unique path
  const ext = file.name.split(".").pop() || "jpg";
  const filePath = `${kitchenId}/${itemId}/${Date.now()}.${ext}`;

  // Read file buffer
  const buffer = Buffer.from(await file.arrayBuffer());

  // Upload to Supabase Storage
  const { error: uploadError } = await supabase.storage
    .from(BUCKET)
    .upload(filePath, buffer, {
      contentType: file.type,
      upsert: false,
    });

  if (uploadError) {
    return NextResponse.json({ error: `Upload failed: ${uploadError.message}` }, { status: 500 });
  }

  // Get public URL
  const { data: urlData } = supabase.storage.from(BUCKET).getPublicUrl(filePath);
  const publicUrl = urlData.publicUrl;

  // Save to item_images table
  const { data: imageRecord, error: dbError } = await supabase
    .from("item_images")
    .insert({
      item_id: itemId,
      url: publicUrl,
      position,
    })
    .select()
    .single();

  if (dbError) {
    return NextResponse.json({ error: dbError.message }, { status: 500 });
  }

  return NextResponse.json({ data: imageRecord }, { status: 201 });
}

/**
 * DELETE /api/admin/upload?id=<image_id>&kitchen_id=<uuid>
 * Delete an image from storage and item_images table.
 */
export async function DELETE(request: NextRequest) {
  const imageId = request.nextUrl.searchParams.get("id");
  const kitchenId = request.nextUrl.searchParams.get("kitchen_id");

  if (!imageId || !kitchenId) {
    return NextResponse.json({ error: "Missing id or kitchen_id" }, { status: 400 });
  }

  const guard = await requireAdminOrManager(kitchenId);
  if (isErrorResponse(guard)) return guard;

  const supabase = createServiceRoleClient();

  // Get image URL to delete from storage
  const { data: image } = await supabase
    .from("item_images")
    .select("url")
    .eq("id", imageId)
    .single();

  if (image?.url) {
    // Extract path from URL
    const urlObj = new URL(image.url);
    const storagePath = urlObj.pathname.split(`/storage/v1/object/public/${BUCKET}/`)[1];
    if (storagePath) {
      await supabase.storage.from(BUCKET).remove([storagePath]);
    }
  }

  // Delete record
  const { error } = await supabase
    .from("item_images")
    .delete()
    .eq("id", imageId);

  if (error) {
    return NextResponse.json({ error: error.message }, { status: 500 });
  }

  return NextResponse.json({ success: true });
}
