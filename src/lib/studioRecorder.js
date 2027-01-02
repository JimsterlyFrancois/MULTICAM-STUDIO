const MIME_CANDIDATES = [
  "video/mp4;codecs=avc1.42E01E,mp4a.40.2",
  "video/mp4;codecs=avc1",
  "video/mp4",
  "video/webm;codecs=vp9,opus",
  "video/webm;codecs=vp8,opus",
  "video/webm",
];

export function pickMimeType() {
  if (typeof MediaRecorder === "undefined") return "";
  return MIME_CANDIDATES.find((type) => MediaRecorder.isTypeSupported(type)) || "";
}

export function drawCover(ctx, video, width, height, alpha = 1) {
  const sourceWidth = video?.videoWidth || 0;
  const sourceHeight = video?.videoHeight || 0;
  if (!sourceWidth || !sourceHeight) return;
  const scale = Math.max(width / sourceWidth, height / sourceHeight);
  const drawWidth = sourceWidth * scale;
  const drawHeight = sourceHeight * scale;
  ctx.globalAlpha = alpha;
  ctx.drawImage(
    video,
    (width - drawWidth) / 2,
    (height - drawHeight) / 2,
    drawWidth,
    drawHeight,
  );
  ctx.globalAlpha = 1;
}

export class StudioRecorder {
  constructor({ canvas, draw, fps = 30, onTick }) {
    this.canvas = canvas;
    this.ctx = canvas.getContext("2d");
    this.draw = draw;
    this.fps = fps;
    this.onTick = onTick;
    this.raf = null;
    this.mediaRecorder = null;
    this.chunks = [];
    this.audioCtx = null;
    this.audioDest = null;
    this.audioSource = null;
    this.accumulated = 0;
    this.startedAt = 0;
    this.paused = false;
    this.lastTick = 0;
    this.mimeType = "";
  }

  get elapsed() {
    return this.accumulated + (this.paused ? 0 : (performance.now() - this.startedAt) / 1000);
  }

  loop = () => {
    try {
      this.draw(this.ctx, this.canvas.width, this.canvas.height);
    } catch {
      // a frame that cannot be drawn is skipped
    }
    if (!this.paused && performance.now() - this.lastTick > 240) {
      this.lastTick = performance.now();
      this.onTick?.(this.elapsed);
    }
    this.raf = requestAnimationFrame(this.loop);
  };

  async start({ audioStream } = {}) {
    const AudioCtx = window.AudioContext || window.webkitAudioContext;
    if (AudioCtx) {
      this.audioCtx = new AudioCtx();
      this.audioDest = this.audioCtx.createMediaStreamDestination();
      await this.audioCtx.resume().catch(() => {});
      this.setAudioStream(audioStream);
    }

    const canvasStream = this.canvas.captureStream(this.fps);
    const tracks = [...canvasStream.getVideoTracks()];
    if (this.audioDest) tracks.push(...this.audioDest.stream.getAudioTracks());
    this.recordStream = new MediaStream(tracks);

    this.mimeType = pickMimeType();
    this.mediaRecorder = new MediaRecorder(this.recordStream, {
      ...(this.mimeType ? { mimeType: this.mimeType } : {}),
      videoBitsPerSecond: 4_500_000,
    });
    this.chunks = [];
    this.mediaRecorder.ondataavailable = (event) => {
      if (event.data?.size) this.chunks.push(event.data);
    };
    this.mediaRecorder.start(1000);
    this.startedAt = performance.now();
    this.accumulated = 0;
    this.paused = false;
    this.loop();
  }

  setAudioStream(stream) {
    if (!this.audioCtx || !this.audioDest) return;
    if (this.audioSource) {
      try {
        this.audioSource.disconnect();
      } catch {
        // already disconnected
      }
      this.audioSource = null;
    }
    const track = stream?.getAudioTracks?.()[0];
    if (!track) return;
    try {
      this.audioSource = this.audioCtx.createMediaStreamSource(new MediaStream([track]));
      this.audioSource.connect(this.audioDest);
    } catch {
      this.audioSource = null;
    }
  }

  pause() {
    if (this.mediaRecorder?.state !== "recording") return;
    this.accumulated += (performance.now() - this.startedAt) / 1000;
    this.mediaRecorder.pause();
    this.paused = true;
    this.onTick?.(this.accumulated);
  }

  resume() {
    if (this.mediaRecorder?.state !== "paused") return;
    this.mediaRecorder.resume();
    this.startedAt = performance.now();
    this.paused = false;
  }

  stop() {
    return new Promise((resolve) => {
      const finish = () => {
        const duration = this.accumulated + (this.paused ? 0 : (performance.now() - this.startedAt) / 1000);
        const type = this.mediaRecorder?.mimeType || this.mimeType || "video/webm";
        const blob = new Blob(this.chunks, { type });
        this.cleanup();
        resolve({ blob, mimeType: type, duration, size: blob.size });
      };
      if (this.mediaRecorder && this.mediaRecorder.state !== "inactive") {
        this.mediaRecorder.onstop = finish;
        this.mediaRecorder.stop();
      } else {
        finish();
      }
    });
  }

  cleanup() {
    if (this.raf) cancelAnimationFrame(this.raf);
    this.raf = null;
    try {
      this.recordStream?.getTracks().forEach((track) => track.stop());
    } catch {
      // tracks already stopped
    }
    try {
      this.audioSource?.disconnect();
    } catch {
      // already disconnected
    }
    this.audioCtx?.close?.().catch?.(() => {});
    this.audioCtx = null;
    this.audioDest = null;
    this.mediaRecorder = null;
  }
}