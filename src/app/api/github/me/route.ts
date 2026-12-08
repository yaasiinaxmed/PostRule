import { connection } from "next/server";
import { getViewer, requireGithubToken } from "@/lib/github";
import { errorResponse, json } from "@/lib/http";

export async function GET(request: Request) {
  await connection();
  try {
    const user = await getViewer(requireGithubToken(request));
    return json({ user });
  } catch (error) {
    return errorResponse(error);
  }
}
