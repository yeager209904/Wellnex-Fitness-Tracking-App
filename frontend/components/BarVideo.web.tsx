import React, { useEffect, useRef, useState } from "react";
import { GrayFrame, Point, measurePath, trackBar } from "@/lib/bar-tracking";

export default function BarVideo() {
  const video = useRef<HTMLVideoElement>(null);
  const canvas = useRef<HTMLCanvasElement>(null);
  const alive = useRef(true);
  const [source, setSource] = useState("");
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
      context.strokeStyle = "#ff4444"; context.lineWidth = 3; context.beginPath();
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
        setStatus(`Tracked ${path.length} frames. Confirm the red path follows the bar.`);
      }
    } catch (error) { if (alive.current) setStatus(error instanceof Error ? error.message : "Video analysis failed."); }
    finally { running.current = false; if (alive.current) setBusy(false); }
  };
  const validScale = Number(scalePixels) > 0 && Number(scaleMeters) > 0;
  const metrics = measurePath(points, validScale ? Number(scaleMeters) / Number(scalePixels) : undefined);
  return <div style={{ color: "white", padding: 20, maxWidth: 760, margin: "auto" }}>
    <h2>Bar path review</h2>
    <input type="file" accept="video/*" disabled={busy} aria-label="Training video" onChange={(event) => {
      const file = event.target.files?.[0]; if (!file) return;
      if (file.size > 250 * 1024 * 1024) { setStatus("Choose a clip smaller than 250 MB."); return; }
      setPoints([]); setScalePixels(""); setSource(URL.createObjectURL(file)); setStatus("Pause at the start of a rep, then click the bar center in the frame below.");
    }} />
    {!!source && <>
      <video ref={video} src={source} controls={!busy} playsInline preload="metadata" style={{ width: "100%", marginTop: 16 }} onLoadedData={() => draw([])}
        onSeeked={() => { if (!running.current) { setPoints([]); draw([]); } }} />
      <canvas ref={canvas} style={{ width: "100%", border: "1px solid #777", cursor: "crosshair" }} onClick={(event) => {
        if (busy || !video.current || !canvas.current) return;
        video.current.pause(); const rect = canvas.current.getBoundingClientRect();
        const point = { x: Math.round((event.clientX - rect.left) * canvas.current.width / rect.width), y: Math.round((event.clientY - rect.top) * canvas.current.height / rect.height), time: video.current.currentTime, confidence: 1 };
        setPoints([point]); draw([point]);
      }} />
      <button disabled={busy || !points.length} onClick={start}>Track next 20 seconds</button>
      <button disabled={!busy} onClick={() => { running.current = false; }}>Stop tracking</button>
      <p>{status}</p>
      <label>Known object size in meters <input type="number" min="0.001" step="0.01" value={scaleMeters} onChange={(event) => setScaleMeters(event.target.value)} /></label>
      <label>Same object's size in pixels in the displayed analysis frame <input type="number" min="1" value={scalePixels} onChange={(event) => setScalePixels(event.target.value)} /></label>
      <p>Horizontal movement {metrics.horizontalPixels.toFixed(1)} pixels.</p>
      <p>{metrics.peakVerticalSpeed === null ? "Enter a scale to estimate vertical speed." : `Peak tracked vertical speed ${metrics.peakVerticalSpeed.toFixed(2)} m/s.`}</p>
      <p>Use a fixed side-view camera and an object in the bar's plane for scale. This tracks the selected image patch. Camera movement, occlusion, or tracking drift can invalidate the measurement.</p>
      <p>There is no universal optimal bar path across lifts. This tool does not diagnose technique or infer a safe next load from video speed.</p>
    </>}
    {!source && <p>{status}</p>}
  </div>;
}
