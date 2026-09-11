import { z } from "zod";
import { readBody, route } from "@/lib/http/route";
import { ValidationError } from "@/lib/http/errors";
import { ALLOWED_IMAGE_TYPES, buildStorageKey, storage } from "@/lib/storage";

const schema = z.object({
  folder: z.enum(["products", "categories", "brands", "settings"]),
  contentType: z.string(),
  fileName: z.string().optional(),
});

/**
 * Issues a short-lived presigned PUT so large images can go straight to R2
 * without passing through the application server.
 */
export const POST = route({ permission: "product.update" }, async ({ request }) => {
  const input = await readBody(request, schema);

  if (!ALLOWED_IMAGE_TYPES.includes(input.contentType as never)) {
    throw new ValidationError(
      `Unsupported file type. Allowed: ${ALLOWED_IMAGE_TYPES.join(", ")}.`,
    );
  }

  const key = buildStorageKey(input.folder, input.contentType, input.fileName);
  return storage.createSignedUpload({ key, contentType: input.contentType });
});
