import { encodeWav, PREVIEW_SECONDS } from "./music-access";

const PREVIEW_RATE = 32000;

/** Reads a song in the browser: its real length, and a separate 30-second clip from the chosen start. */
export async function prepareSong(file: File, previewStart: number): Promise<{ durationSeconds: number; preview: Blob }> {
  const probe = new OfflineAudioContext(1, 1, PREVIEW_RATE);
  let song: AudioBuffer;
  try { song = await probe.decodeAudioData(await file.arrayBuffer()); }
  catch { throw new Error("This browser could not read the song. Check the file, or save it as MP3 and try again."); }
  const start = Math.min(Math.max(previewStart, 0), Math.max(song.duration - PREVIEW_SECONDS, 0));
  const length = Math.min(PREVIEW_SECONDS, song.duration - start);
  const render = new OfflineAudioContext(1, Math.max(1, Math.floor(length * PREVIEW_RATE)), PREVIEW_RATE);
  const source = render.createBufferSource();
  source.buffer = song;
  source.connect(render.destination);
  source.start(0, start, length);
  const clip = await render.startRendering();
  return { durationSeconds: Math.round(song.duration), preview: new Blob([encodeWav(clip.getChannelData(0), PREVIEW_RATE)], { type: "audio/wav" }) };
}

/** Sends a file to its one-time upload address with real progress, which fetch cannot report. */
export function sendFile(url: string, body: Blob, type: string, onProgress: (fraction: number) => void): Promise<void> {
  return new Promise((resolve, reject) => {
    const request = new XMLHttpRequest();
    request.open("PUT", url);
    request.setRequestHeader("content-type", type);
    request.upload.onprogress = (e) => { if (e.lengthComputable) onProgress(e.loaded / e.total); };
    request.onload = () => (request.status < 300 ? resolve() : reject(new Error("The upload was refused. Try again.")));
    request.onerror = () => reject(new Error("The connection dropped. Try again."));
    request.send(body);
  });
}

/** "03 - Song Name.mp3" becomes "Song Name". */
export function titleFromFile(name: string): string {
  return name.replace(/\.[^.]+$/, "").replace(/[_]+/g, " ").replace(/^\s*\d{1,3}\s*[-.)]\s*/, "").replace(/\s+/g, " ").trim() || "Untitled song";
}
