import { z } from "zod";
import { errorResponse, HttpError, json, readJson, uuidSchema } from "@/lib/http";
import { deleteRule, setRuleActive } from "@/lib/repo";

type Context = { params: Promise<{ id: string }> };

const patchSchema = z.object({ active: z.boolean() });

export async function PATCH(request: Request, { params }: Context) {
  try {
    const id = uuidSchema.parse((await params).id);
    const { active } = await readJson(request, patchSchema);
    const rule = await setRuleActive(id, active);
    if (!rule) throw new HttpError(404, "Rule not found.", "NOT_FOUND");
    return json({ rule });
  } catch (error) {
    return errorResponse(error);
  }
}

export async function DELETE(_request: Request, { params }: Context) {
  try {
    const id = uuidSchema.parse((await params).id);
    const deleted = await deleteRule(id);
    if (!deleted) throw new HttpError(404, "Rule not found.", "NOT_FOUND");
    return json({ deleted: true, id });
  } catch (error) {
    return errorResponse(error);
  }
}
