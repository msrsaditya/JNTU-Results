import { DatabaseUnavailableError } from "@/lib/db";
import { getStudentPhoto } from "@/lib/queries";

export const dynamic = "force-dynamic";

type RouteContext = {
  params: Promise<{ hallTicket: string }>;
};

function safeDecode(value: string): string {
  try {
    return decodeURIComponent(value);
  } catch {
    return value;
  }
}

export async function GET(_request: Request, context: RouteContext) {
  const { hallTicket } = await context.params;
  const decoded = safeDecode(hallTicket);

  try {
    const photo = getStudentPhoto(decoded);
    if (!photo) {
      return new Response("Photo not found", {
        status: 404,
        headers: { "Content-Type": "text/plain; charset=utf-8" },
      });
    }
    return new Response(new Uint8Array(photo.data), {
      status: 200,
      headers: {
        "Content-Type": photo.contentType,
        "Content-Length": String(photo.data.length),
        "Cache-Control": "private, max-age=60",
        "X-Content-Type-Options": "nosniff",
      },
    });
  } catch (error) {
    if (error instanceof DatabaseUnavailableError) {
      return new Response("Results database unavailable", {
        status: 503,
        headers: { "Content-Type": "text/plain; charset=utf-8" },
      });
    }
    return new Response("Unable to load photo", {
      status: 500,
      headers: { "Content-Type": "text/plain; charset=utf-8" },
    });
  }
}
