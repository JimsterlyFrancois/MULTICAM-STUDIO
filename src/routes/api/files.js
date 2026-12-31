import { createFileRoute } from "@tanstack/react-router";
import { env } from "cloudflare:workers";
import { getCurrentUser } from "@/lib/auth.server";
import { getDb, ownerKey } from "@/lib/cloudflare.server";

const MAX_UPLOAD_BYTES = 1024 * 1024 * 1024;
const ALLOWED_TYPES = new Set(["video/mp4", "video/webm"]);
const reply = (data, status = 200, headers = {}) =>
  Response.json(data, { status, headers });

function isSameOrigin(request) {
  const origin = request.headers.get("Origin");
  if (!origin) return false;
  try {
    return new URL(origin).origin === new URL(request.url).origin;
  } catch {
    return false;
  }
}

export const Route = createFileRoute("/api/files")({
  server: {
    handlers: {
      POST: async ({ request }) => {
        if (!isSameOrigin(request)) {
          return reply({ error: "Requête inter-origines refusée." }, 403);
        }

        const user = await getCurrentUser(request);
        if (!user?.id) {
          return reply(
            { error: "Connectez-vous pour sauvegarder une production dans le cloud." },
            401,
          );
        }

        const declaredLength = Number(request.headers.get("Content-Length") || 0);
        if (declaredLength > MAX_UPLOAD_BYTES + 1024 * 1024) {
          return reply({ error: "Fichier trop volumineux (maximum 1 Go)." }, 413);
        }

        const form = await request.formData();
        const file = form.get("file");
        if (!(file instanceof File) || file.size < 1 || file.size > MAX_UPLOAD_BYTES) {
          return reply({ error: "Fichier invalide ou trop volumineux (maximum 1 Go)." }, 400);
        }
        const mimeType = String(file.type || "").split(";")[0].trim().toLowerCase();
        if (!ALLOWED_TYPES.has(mimeType)) {
          return reply({ error: "Format refusé : seuls les fichiers MP4 et WebM sont acceptés." }, 415);
        }
        if (!env.MEDIA_BUCKET) {
          return reply({ error: "Le stockage cloud n'est pas configuré." }, 503);
        }

        const extension = mimeType === "video/mp4" ? "mp4" : "webm";
        const key = `users/${user.id}/productions/${crypto.randomUUID()}.${extension}`;
        await env.MEDIA_BUCKET.put(key, file.stream(), {
          httpMetadata: {
            contentType: mimeType,
            contentDisposition: "attachment",
            cacheControl: "private, no-store",
          },
        });
        return reply({ file_uri: "r2://" + key }, 201, {
          "Cache-Control": "private, no-store",
        });
      },

      GET: async ({ request }) => {
        const user = await getCurrentUser(request);
        const owner = ownerKey(request, user);
        const key = new URL(request.url).searchParams.get("key");
        if (!user?.id || !key || !key.startsWith(`users/${user.id}/productions/`) || !env.MEDIA_BUCKET) {
          return reply({ error: "Accès refusé." }, 403, {
            "Cache-Control": "private, no-store",
          });
        }

        const row = await getDb()
          .prepare(
            "SELECT id FROM records WHERE entity='Production' AND owner_id=? AND json_extract(data,'$.file_uri')=?",
          )
          .bind(owner, "r2://" + key)
          .first();
        if (!row) {
          return reply({ error: "Accès refusé." }, 403, {
            "Cache-Control": "private, no-store",
          });
        }

        const object = await env.MEDIA_BUCKET.get(key);
        if (!object) {
          return reply({ error: "Fichier introuvable." }, 404, {
            "Cache-Control": "private, no-store",
          });
        }

        const headers = new Headers();
        object.writeHttpMetadata(headers);
        headers.set("etag", object.httpEtag);
        headers.set("Cache-Control", "private, no-store");
        headers.set("X-Content-Type-Options", "nosniff");
        headers.set("Content-Disposition", "attachment");
        return new Response(object.body, { headers });
      },
    },
  },
});
