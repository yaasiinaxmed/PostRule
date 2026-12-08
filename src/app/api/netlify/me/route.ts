import { connection } from "next/server";
import { errorResponse, json } from "@/lib/http";
import { getNetlifyUser, requireNetlifyToken } from "@/lib/netlify";

export async function GET(request: Request) {
  await connection();
  try {
    const user = await getNetlifyUser(requireNetlifyToken(request));
    return json({ user });
  } catch (error) {
    return errorResponse(error);
  }
}
