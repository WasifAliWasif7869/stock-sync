import { readBody, route } from "@/lib/http/route";
import { savedFilterSchema } from "@/modules/products/schemas";
import { deleteSavedFilter, updateSavedFilter } from "@/modules/filters/service";

type Params = { id: string };

export const PATCH = route<Params>({}, async ({ params, request, user, can }) => {
  const input = await readBody(request, savedFilterSchema.partial());
  return updateSavedFilter(
    params.id,
    input,
    user.id,
    can("role.manage") || can("user.manage"),
  );
});

export const DELETE = route<Params>({}, async ({ params, user, can }) =>
  deleteSavedFilter(params.id, user.id, can("role.manage")),
);
