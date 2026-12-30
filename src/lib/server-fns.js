import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";

const MAX_CAMERAS = 4;

function sessionView(session) {
  if (!session) return null;
  return {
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
  };
}

function signalView(record) {
  return {
    id: record.id,
    camera_id: record.camera_id,
    type: record.type,
    payload: record.payload,
    created_date: record.created_date,
  };
}

// Anyone may look a session up with its code: the code is the authorisation.
export const lookupSession = createServerFn({ method: "POST" })
  .validator(z.object({ code: z.string().min(4).max(12) }))
  .handler(async ({ data, context }) => {
    const admin = context.getBase44().asServiceRole;
    const code = data.code.trim().toUpperCase();
    const result = await admin.entities.Session.filter(
      { join_code: code, status: { $in: ["standby", "live"] } },
      { sort: "-created_date", limit: 1 },
    );
    const session = result?.items?.[0] ?? null;
    if (!session) return { session: null, devices: 0, maxCameras: MAX_CAMERAS };
    const devices = await admin.entities.CameraParticipant.count({ session_id: session.id });
    return {
      session: {
        id: session.id,
        title: session.title,
        director_name: session.director_name,
        status: session.status,
        record_quality: session.record_quality,
      },
      devices,
      maxCameras: MAX_CAMERAS,
    };
  });

// The sessions this device created, so the console lists its own productions.
export const mySessions = createServerFn({ method: "POST" })
  .validator(
    z.object({
      ids: z.array(z.string().min(1).max(64)).max(30).optional(),
      limit: z.number().min(1).max(50).optional(),
    }),
  )
  .handler(async ({ data, context }) => {
    const ids = data.ids ?? [];
    if (!ids.length) return { sessions: [] };
    const admin = context.getBase44().asServiceRole;
    const records = await Promise.all(
      ids.map((id) => admin.entities.Session.get(id).catch(() => null)),
    );
    const sessions = records
      .filter(Boolean)
      .sort((a, b) => String(b.created_date).localeCompare(String(a.created_date)))
      .slice(0, data.limit ?? 20);
    const enriched = await Promise.all(
      sessions.map(async (session) => {
        const devices = await admin.entities.CameraParticipant.count({
          session_id: session.id,
        });
        return { ...sessionView(session), devices };
      }),
    );
    return { sessions: enriched };
  });

export const studioTick = createServerFn({ method: "POST" })
  .validator(z.object({ sessionId: z.string().min(1).max(64) }))
  .handler(async ({ data, context }) => {
    const admin = context.getBase44().asServiceRole;
    const session = await admin.entities.Session.get(data.sessionId).catch(() => null);
    if (!session) return { session: null, participants: [], signals: [] };

    const participantsResult = await admin.entities.CameraParticipant.filter(
      { session_id: data.sessionId },
      { sort: "created_date", limit: 20 },
    );
    const signalsResult = await admin.entities.Signal.filter(
      { session_id: data.sessionId, from: "camera" },
      { sort: "created_date", limit: 60 },
    );

    if (Math.random() < 0.08) {
      const cutoff = new Date(Date.now() - 3 * 60 * 1000).toISOString();
      admin.entities.Signal.deleteMany({
        session_id: data.sessionId,
        created_date: { $lt: cutoff },
      }).catch(() => {});
    }

    return {
      session: sessionView(session),
      participants: participantsResult?.items ?? participantsResult ?? [],
      signals: (signalsResult?.items ?? signalsResult ?? []).map(signalView),
    };
  });

export const cameraTick = createServerFn({ method: "POST" })
  .validator(
    z.object({
      sessionId: z.string().min(1).max(64),
      participantId: z.string().min(1).max(64),
    }),
  )
  .handler(async ({ data, context }) => {
    const admin = context.getBase44().asServiceRole;
    const participant = await admin
      .entities.CameraParticipant.get(data.participantId)
      .catch(() => null);
    if (!participant || participant.session_id !== data.sessionId) {
      throw Object.assign(new Error("Cette caméra n'appartient pas à la session."), {
        status: 403,
      });
    }

    const session = await admin.entities.Session.get(data.sessionId).catch(() => null);
    const lastSeen = participant.last_seen ? new Date(participant.last_seen).getTime() : 0;
    if (Date.now() - lastSeen > 8000) {
      admin.entities.CameraParticipant.update(data.participantId, {
        last_seen: new Date().toISOString(),
      }).catch(() => {});
    }

    const signalsResult = await admin.entities.Signal.filter(
      { session_id: data.sessionId, camera_id: data.participantId, from: "director" },
      { sort: "created_date", limit: 60 },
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
      participant,
      signals: (signalsResult?.items ?? signalsResult ?? []).map(signalView),
    };
  });

export const postSignal = createServerFn({ method: "POST" })
  .validator(
    z.object({
      sessionId: z.string().min(1).max(64),
      cameraId: z.string().min(1).max(64),
      role: z.enum(["director", "camera"]),
      type: z.enum(["offer", "answer", "candidate"]),
      payload: z.string().min(2).max(20000),
    }),
  )
  .handler(async ({ data, context }) => {
    const admin = context.getBase44().asServiceRole;

    if (data.role === "director") {
      const session = await admin.entities.Session.get(data.sessionId).catch(() => null);
      if (!session) throw Object.assign(new Error("Session introuvable."), { status: 404 });
    } else {
      const participant = await admin
        .entities.CameraParticipant.get(data.cameraId)
        .catch(() => null);
      if (!participant || participant.session_id !== data.sessionId) {
        throw Object.assign(new Error("Cette caméra n'appartient pas à la session."), {
          status: 403,
        });
      }
    }

    await admin.entities.Signal.create({
      session_id: data.sessionId,
      camera_id: data.cameraId,
      from: data.role,
      type: data.type,
      payload: data.payload,
    });
    return { ok: true };
  });