import { errorResponse, HttpError, json, uuidSchema } from "@/lib/http";
import { deleteEvaluation } from "@/lib/repo";

type Context = { params: Promise<{ id: string }> };

export async function DELETE(_request: Request, { params }: Context) {
  try {
    const id = uuidSchema.parse((await params).id);
    const deleted = await deleteEvaluation(id);
    if (!deleted) throw new HttpError(404, "Check not found.", "NOT_FOUND");
    return json({ deleted: true, id });
  } catch (error) {
    return errorResponse(error);
  }
}
