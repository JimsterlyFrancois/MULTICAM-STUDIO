import { createServerFn } from "@tanstack/react-start";
import { getRequest } from "@tanstack/react-start/server";
import { z } from "zod";
import { getDb, ownerKey } from "@/lib/cloudflare.server";
import { getCurrentUser } from "@/lib/auth.server";
import { deviceId } from "@/lib/guest";
import { localApiBaseUrl, localApiHeaders } from "@/lib/localHost";

const MAX_CAMERAS = 4;

const get = async (entity, id) => {
  const row = await getDb()
    .prepare("SELECT id,owner_id,data,created_at FROM records WHERE entity=? AND id=?")
    .bind(entity, id)
    .first();
  return row
    ? {
        ...JSON.parse(row.data),
        id: row.id,
        owner_id: row.owner_id,
        created_date: new Date(row.created_at).toISOString(),
      }
    : null;
};

const query = async (entity, sql, values = []) => {
  const result = await getDb()
    .prepare(
      "SELECT id,owner_id,data,created_at FROM records WHERE entity=? " +
        sql +
        " ORDER BY created_at DESC LIMIT 300",
    )
    .bind(entity, ...values)
    .all();
  return (result.results || []).map((row) => ({
    ...JSON.parse(row.data),
    id: row.id,
    owner_id: row.owner_id,
    created_date: new Date(row.created_at).toISOString(),
  }));
};

const save = async (entity, owner, data) => {
  const id = crypto.randomUUID();
  const now = Date.now();
  const record = { ...data, id, created_date: new Date(now).toISOString() };
  await getDb()
    .prepare(
      "INSERT INTO records(id,entity,owner_id,data,created_at,updated_at) VALUES(?,?,?,?,?,?)",
    )
    .bind(id, entity, owner, JSON.stringify(record), now, now)
    .run();
  return record;
};

const patch = async (entity, id, data) => {
  const old = await get(entity, id);
  if (!old) return null;
  const next = { ...old, ...data, updated_date: new Date().toISOString() };
  delete next.owner_id;
  await getDb()
    .prepare("UPDATE records SET data=?,updated_at=? WHERE entity=? AND id=?")
    .bind(JSON.stringify(next), Date.now(), entity, id)
    .run();
  return next;
};

// Server functions do not inherit the custom x-device-id header used by the API client.
// Pass the stable local device ID explicitly so guest sessions remain visible to their creator.
const owner = async (deviceId) => {
  const request = getRequest();
  const user = await getCurrentUser(request);
  if (user?.id) return ownerKey(request, user);
  const id = String(deviceId || request.headers.get("x-device-id") || "anonymous").slice(0, 120);
  return `device:${id}`;
};

const sessionView = (session) =>
  session
    ? {
        id: session.id,
        title: session.title,
        join_code: session.join_code,
        director_name: session.director_name,
        status: session.status,
        recording_state: session.recording_state,
        active_camera_id: session.active_camera_id || null,
        record_quality: session.record_quality,
        broadcast_target: session.broadcast_target || "",
        broadcast_rtmp_url: session.broadcast_rtmp_url || "",
        broadcast_note: session.broadcast_note || "",
        started_at: session.started_at,
      }
    : null;

const signalView = (signal) => ({
  id: signal.id,
  camera_id: signal.camera_id,
  type: signal.type,
  payload: signal.payload,
  created_date: signal.created_date,
});

const lookupSessionServer = createServerFn({ method: "POST" })
  .validator(z.object({ code: z.string().min(4).max(12) }))
  .handler(async ({ data }) => {
    const code = data.code.trim().toUpperCase();
    const row = await getDb()
      .prepare(
        "SELECT id,data FROM records WHERE entity='Session' AND json_extract(data,'$.join_code')=? AND json_extract(data,'$.status') IN ('standby','live') ORDER BY created_at DESC LIMIT 1",
      )
      .bind(code)
      .first();
    if (!row) return { session: null, devices: 0, maxCameras: MAX_CAMERAS };

    const session = { ...JSON.parse(row.data), id: row.id };
    const count = await getDb()
      .prepare(
        "SELECT COUNT(*) AS count FROM records WHERE entity='CameraParticipant' AND json_extract(data,'$.session_id')=? AND json_extract(data,'$.connection_state')!='disconnected'",
      )
      .bind(session.id)
      .first();

    return {
      session: {
        id: session.id,
        title: session.title,
        join_code: session.join_code,
        director_name: session.director_name,
        status: session.status,
        record_quality: session.record_quality,
      },
      devices: count?.count || 0,
      maxCameras: MAX_CAMERAS,
    };
  });

const mySessionsServer = createServerFn({ method: "POST" })
  .validator(
    z.object({
      ids: z.array(z.string().min(1).max(64)).max(30).optional(),
      limit: z.number().min(1).max(50).optional(),
      deviceId: z.string().min(1).max(120).optional(),
    }),
  )
  .handler(async ({ data }) => {
    const currentOwner = await owner(data.deviceId);
    // Read the owner's persisted sessions from D1 instead of relying only on localStorage IDs.
    // This keeps sessions visible if the local remembered-session list is empty or was cleared.
    const list = await query("Session", "AND owner_id=?", [currentOwner]);
    const valid = list
      .filter((session) => session && session.owner_id === currentOwner)
      .sort((a, b) => String(b.created_date).localeCompare(String(a.created_date)))
      .slice(0, data.limit || 20);

    const sessions = await Promise.all(
      valid.map(async (session) => {
        const count = await getDb()
          .prepare(
            "SELECT COUNT(*) AS count FROM records WHERE entity='CameraParticipant' AND json_extract(data,'$.session_id')=?",
          )
          .bind(session.id)
          .first();
        return { ...sessionView(session), devices: count?.count || 0 };
      }),
    );
    return { sessions };
  });

const studioTickServer = createServerFn({ method: "POST" })
  .validator(
    z.object({
      sessionId: z.string().min(1).max(64),
      deviceId: z.string().min(1).max(120).optional(),
    }),
  )
  .handler(async ({ data }) => {
    const currentOwner = await owner(data.deviceId);
    const session = await get("Session", data.sessionId);
    if (!session || session.owner_id !== currentOwner) {
      return { session: null, participants: [], signals: [] };
    }

    const participants = await query(
      "CameraParticipant",
      "AND json_extract(data,'$.session_id')=?",
      [data.sessionId],
    );
    const signals = await query(
      "Signal",
      "AND json_extract(data,'$.session_id')=? AND json_extract(data,'$.from')='camera'",
      [data.sessionId],
    );
    await getDb()
      .prepare(
        "DELETE FROM records WHERE entity='Signal' AND json_extract(data,'$.session_id')=? AND created_at<?",
      )
      .bind(data.sessionId, Date.now() - 180000)
      .run();

    return { session: sessionView(session), participants, signals: signals.map(signalView) };
  });

const cameraTickServer = createServerFn({ method: "POST" })
  .validator(
    z.object({
      sessionId: z.string().min(1).max(64),
      participantId: z.string().min(1).max(64),
      deviceId: z.string().min(1).max(120).optional(),
    }),
  )
  .handler(async ({ data }) => {
    const currentOwner = await owner(data.deviceId);
    const participant = await get("CameraParticipant", data.participantId);
    if (
      !participant ||
      participant.owner_id !== currentOwner ||
      participant.session_id !== data.sessionId
    ) {
      throw Object.assign(new Error("Cette caméra n'appartient pas à la session."), {
        status: 403,
      });
    }

    const session = await get("Session", data.sessionId);
    const updated = await patch("CameraParticipant", data.participantId, {
      last_seen: new Date().toISOString(),
    });
    const signals = await query(
      "Signal",
      "AND json_extract(data,'$.session_id')=? AND json_extract(data,'$.camera_id')=? AND json_extract(data,'$.from')='director'",
      [data.sessionId, data.participantId],
    );

    return {
      session: session
        ? {
            id: session.id,
            title: session.title,
            status: session.status,
            recording_state: session.recording_state,
            active_camera_id: session.active_camera_id || null,
            record_quality: session.record_quality,
          }
        : null,
      participant: updated,
      signals: signals.map(signalView),
    };
  });

const postSignalServer = createServerFn({ method: "POST" })
  .validator(
    z.object({
      sessionId: z.string().min(1).max(64),
      cameraId: z.string().min(1).max(64),
      role: z.enum(["director", "camera"]),
      type: z.enum(["offer", "answer", "candidate"]),
      payload: z.string().min(2).max(20000),
      deviceId: z.string().min(1).max(120).optional(),
    }),
  )
  .handler(async ({ data }) => {
    const currentOwner = await owner(data.deviceId);
    if (data.role === "director") {
      const session = await get("Session", data.sessionId);
      if (!session || session.owner_id !== currentOwner) {
        throw Object.assign(new Error("Session introuvable."), { status: 404 });
      }
    } else {
      const participant = await get("CameraParticipant", data.cameraId);
      if (
        !participant ||
        participant.owner_id !== currentOwner ||
        participant.session_id !== data.sessionId
      ) {
        throw Object.assign(new Error("Cette caméra n'appartient pas à la session."), {
          status: 403,
        });
      }
    }

    await save("Signal", currentOwner, {
      session_id: data.sessionId,
      camera_id: data.cameraId,
      from: data.role,
      type: data.type,
      payload: data.payload,
    });
    return { ok: true };
  });


async function localStudioRequest(operation, data = {}) {
  const base = localApiBaseUrl();
  if (!base) throw new Error("Adresse du PC non configurée.");
  const response = await fetch(`${base}/api/studio`, {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      "x-device-id": deviceId(),
      ...(await localApiHeaders()),
    },
    body: JSON.stringify({ operation, data }),
  });
  const result = await response.json().catch(() => ({}));
  if (!response.ok) {
    const error = new Error(result.error || "Le service local du PC est indisponible.");
    error.status = response.status;
    throw error;
  }
  return result;
}

// On Windows, all session operations use the embedded local service.
// On Android, the same calls use the private PC address entered on the camera screen.
// Browser/cloud deployments retain their Cloudflare server functions.
export const lookupSession = ({ data }) =>
  localApiBaseUrl() ? localStudioRequest("lookupSession", data) : lookupSessionServer({ data });
export const mySessions = ({ data }) =>
  localApiBaseUrl() ? localStudioRequest("mySessions", data) : mySessionsServer({ data });
export const studioTick = ({ data }) =>
  localApiBaseUrl() ? localStudioRequest("studioTick", data) : studioTickServer({ data });
export const cameraTick = ({ data }) =>
  localApiBaseUrl() ? localStudioRequest("cameraTick", data) : cameraTickServer({ data });
export const postSignal = ({ data }) =>
  localApiBaseUrl() ? localStudioRequest("postSignal", data) : postSignalServer({ data });
