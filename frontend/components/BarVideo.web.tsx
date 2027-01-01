import React, { useEffect, useRef, useState, type CSSProperties } from "react";
import { strength } from "@/lib/strength-theme";
import { GrayFrame, Point, measurePath, trackBar } from "@/lib/bar-tracking";

export default function BarVideo() {
  const video = useRef<HTMLVideoElement>(null);
  const canvas = useRef<HTMLCanvasElement>(null);
  const alive = useRef(true);
  const [source, setSource] = useState("");
  const [fileName, setFileName] = useState("");
  const [points, setPoints] = useState<Point[]>([]);
  const [status, setStatus] = useState("Select a side-view training video. The clip stays on this device.");
  const [busy, setBusy] = useState(false);
  const [scalePixels, setScalePixels] = useState("");
  const [scaleMeters, setScaleMeters] = useState("0.45");
  const running = useRef(false);
  useEffect(() => { alive.current = true; return () => { alive.current = false; running.current = false; }; }, []);
  useEffect(() => () => { if (source) URL.revokeObjectURL(source); }, [source]);

  const draw = (path = points): GrayFrame | null => {
    const clip = video.current; const surface = canvas.current;
    if (!clip || !surface || !clip.videoWidth) return null;
    const context = surface.getContext("2d", { willReadFrequently: true });
    if (!context) return null;
    const width = Math.min(640, clip.videoWidth);
    surface.width = width; surface.height = Math.round(clip.videoHeight * width / clip.videoWidth);
    context.drawImage(clip, 0, 0, surface.width, surface.height);
    const rgba = context.getImageData(0, 0, surface.width, surface.height).data;
    const gray = new Uint8ClampedArray(surface.width * surface.height);
    for (let i = 0; i < gray.length; i++) gray[i] = .299 * rgba[i * 4] + .587 * rgba[i * 4 + 1] + .114 * rgba[i * 4 + 2];
    if (path.length) {
      context.strokeStyle = strength.accent; context.lineWidth = 3; context.shadowColor = "#10140b"; context.shadowBlur = 4; context.beginPath();
      path.forEach((point, index) => index ? context.lineTo(point.x, point.y) : context.moveTo(point.x, point.y)); context.stroke();
      const last = path[path.length - 1]; context.beginPath(); context.arc(last.x, last.y, 6, 0, 2 * Math.PI); context.stroke();
    }
    return { width: surface.width, height: surface.height, data: gray };
  };
  const seek = (time: number) => new Promise<void>((resolve, reject) => {
    const clip = video.current;
    if (!clip) return reject(new Error("Video is not available."));
    if (Math.abs(clip.currentTime - time) < .001) return resolve();
    const cleanup = () => { clip.removeEventListener("seeked", done); clip.removeEventListener("error", failed); clearTimeout(timer); };
    const done = () => { cleanup(); resolve(); };
    const failed = () => { cleanup(); reject(new Error("Could not decode this video.")); };
    const timer = setTimeout(failed, 5000);
    clip.addEventListener("seeked", done); clip.addEventListener("error", failed); clip.currentTime = time;
  });
  const start = async () => {
    const clip = video.current;
    if (running.current || !clip || !points.length) return;
    running.current = true; setBusy(true); clip.pause();
    const path = [points[points.length - 1]];
    let previous = draw(path);
    try {
      if (!previous) throw new Error("Load a video frame first.");
      const end = Math.min(clip.duration, clip.currentTime + 20);
      for (let time = clip.currentTime + 1 / 15; time < end && alive.current && running.current; time += 1 / 15) {
        await seek(time);
        if (!alive.current || !running.current) break;
        const next = draw(path);
        if (!next) throw new Error("Video frame could not be read.");
        const match = trackBar(previous, next, path[path.length - 1]);
        if (!match) { setStatus("Tracking lost confidence. Pause on the bar and select its center again."); break; }
        path.push({ ...match, time }); previous = next;
        setPoints([...path]); draw(path);
        setStatus(`Tracked ${path.length} frames. Confirm the lime trace follows the bar.`);
      }
    } catch (error) { if (alive.current) setStatus(error instanceof Error ? error.message : "Video analysis failed."); }
    finally { running.current = false; if (alive.current) setBusy(false); }
  };
  const validScale = Number(scalePixels) > 0 && Number(scaleMeters) > 0;
  const metrics = measurePath(points, validScale ? Number(scaleMeters) / Number(scalePixels) : undefined);
  return (
    <section style={styles.screen}>
      <label style={{ ...styles.panel, ...styles.picker }}>
        <span style={styles.pickerMark} aria-hidden="true">↗</span>
        <span style={styles.pickerCopy}>
          <strong>{fileName || "Choose a training clip"}</strong>
          <span style={styles.muted}>{fileName ? "Select to change your clip" : "Side view · Up to 250 MB · Stays on your device"}</span>
        </span>
        <input type="file" accept="video/*" disabled={busy} aria-label="Training video" style={styles.file}
          onChange={(event) => {
            const file = event.target.files?.[0];
            if (!file) return;
            if (file.size > 250 * 1024 * 1024) { setStatus("Choose a clip smaller than 250 MB."); return; }
            setFileName(file.name);
            setPoints([]);
            setScalePixels("");
            setSource(URL.createObjectURL(file));
            setStatus("Pause at the start of a rep. Select the bar center in the analysis frame.");
          }}
        />
      </label>
      <p role="status" style={styles.status}>{status}</p>
      {source && (
        <>
          <section style={styles.panel} aria-label="Clip and analysis frame">
            <h2 style={styles.heading}>Clip</h2>
            <video ref={video} src={source} controls={!busy} playsInline preload="metadata" style={styles.video}
              onError={() => setStatus("This browser could not open the video. Try an MP4 or WebM clip.")}
              onLoadedData={() => draw([])} onSeeked={() => { if (!running.current) { setPoints([]); draw([]); } }} />
            <h2 style={styles.heading}>Analysis frame</h2>
            <canvas ref={canvas} aria-label="Select the bar center in the analysis frame" style={styles.canvas} onClick={(event) => {
              const clip = video.current;
              const frame = canvas.current;
              if (busy || !clip || !frame) return;
              clip.pause();
              const rect = frame.getBoundingClientRect();
              const point = {
                x: Math.round((event.clientX - rect.left) * frame.width / rect.width),
                y: Math.round((event.clientY - rect.top) * frame.height / rect.height),
                time: clip.currentTime,
                confidence: 1,
              };
              setPoints([point]);
              draw([point]);
              setStatus("Bar selected. Start tracking to see its path.");
            }} />
            <div style={styles.row}>
              <button disabled={busy || !points.length} style={{ ...styles.primary, opacity: busy || !points.length ? .5 : 1 }} onClick={start}>
                {busy ? "Tracking…" : "Track next 20 seconds"}
              </button>
              {busy && <button style={styles.secondary} onClick={() => { running.current = false; }}>Stop</button>}
            </div>
          </section>
          <section style={styles.panel} aria-label="Bar path measurements">
            <h2 style={styles.heading}>Bar movement</h2>
            <div style={styles.row}>
              <div style={styles.stat}>
                <span style={styles.statLabel}>Horizontal travel</span>
                <strong style={styles.statValue}>{points.length > 1 ? metrics.horizontalPixels.toFixed(1) + " px" : "—"}</strong>
              </div>
              <div style={styles.stat}>
                <span style={styles.statLabel}>Peak vertical speed</span>
                <strong style={styles.statValue}>{metrics.peakVerticalSpeed === null ? "—" : metrics.peakVerticalSpeed.toFixed(2) + " m/s"}</strong>
              </div>
            </div>
            <details style={styles.details}>
              <summary style={styles.summary}>Calibrate speed</summary>
              <p style={styles.status}>Measure an object in the same plane as the bar. Enter its real size and its size in the analysis frame.</p>
              <label style={styles.scaleLabel}>Object size in meters
                <input style={styles.scaleInput} type="number" min="0.001" step="0.01" value={scaleMeters} onChange={(event) => setScaleMeters(event.target.value)} />
              </label>
              <label style={styles.scaleLabel}>Object size in pixels
                <input style={styles.scaleInput} type="number" min="1" value={scalePixels} onChange={(event) => setScalePixels(event.target.value)} />
              </label>
            </details>
            <p style={styles.status}>Check that the trace stays on the bar. Camera movement and occlusion can make these measurements inaccurate.</p>
          </section>
        </>
      )}
    </section>
  );
}

const styles = {
  screen: { display: "grid", gap: 12, color: strength.text, minWidth: 0, fontFamily: "Rubik-Regular, system-ui, sans-serif" },
  panel: { backgroundColor: strength.surface, border: "1px solid " + strength.border, borderRadius: 6, padding: 14, display: "grid", gap: 10, minWidth: 0 },
  picker: { position: "relative", gridTemplateColumns: "44px 1fr", alignItems: "center", cursor: "pointer", borderColor: strength.accent, borderStyle: "dashed" },
  pickerMark: { width: 39, height: 39, display: "grid", placeItems: "center", backgroundColor: strength.accent, color: strength.ink, fontSize: 23, borderRadius: 4 },
  pickerCopy: { display: "grid", gap: 5, overflowWrap: "anywhere", fontSize: 16 },
  muted: { color: strength.muted, fontSize: 12, lineHeight: 1.45 },
  file: { opacity: 0, position: "absolute", inset: 0, width: "100%", height: "100%", cursor: "pointer" },
  status: { margin: 0, color: strength.muted, fontSize: 13, lineHeight: 1.5, overflowWrap: "anywhere" },
  heading: { margin: 0, color: strength.text, fontSize: 18, letterSpacing: "-0.25px" },
  video: { width: "100%", maxHeight: 300, borderRadius: 5, backgroundColor: strength.background },
  canvas: { display: "block", width: "100%", boxSizing: "border-box", border: "1px solid " + strength.border, borderRadius: 5, cursor: "crosshair", backgroundColor: strength.background },
  row: { display: "flex", flexWrap: "wrap", gap: 8 },
  primary: { border: 0, backgroundColor: strength.accent, color: strength.ink, fontWeight: 700, minHeight: 44, borderRadius: 5, padding: "9px 13px", cursor: "pointer" },
  secondary: { border: "1px solid " + strength.border, color: strength.text, backgroundColor: strength.input, minHeight: 44, borderRadius: 5, padding: "9px 13px", cursor: "pointer" },
  stat: { flex: "1 1 110px", display: "grid", gap: 5, backgroundColor: strength.paper, padding: 10, borderLeft: "4px solid " + strength.accent, borderRadius: 4 },
  statLabel: { color: strength.paperMuted, fontSize: 12 },
  statValue: { color: strength.ink, fontSize: 21, fontVariantNumeric: "tabular-nums" },
  details: { border: "1px solid " + strength.border, borderRadius: 5, padding: "0 10px 5px" },
  summary: { cursor: "pointer", color: strength.accent, padding: "10px 0", fontSize: 14 },
  scaleLabel: { display: "flex", color: strength.text, alignItems: "center", justifyContent: "space-between", gap: 8, margin: "8px 0", fontSize: 13 },
  scaleInput: { width: 72, minHeight: 36, border: "1px solid " + strength.border, color: strength.text, backgroundColor: strength.input, borderRadius: 5, padding: "0 7px" },
} satisfies Record<string, CSSProperties>;
