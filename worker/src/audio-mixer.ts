import { spawn } from "node:child_process";
import { promises as fs } from "node:fs";

const ffmpeg = process.env.FFMPEG_BIN ?? "ffmpeg";

function run(args: string[]) {
  return new Promise<void>((resolve, reject) => {
    const child = spawn(ffmpeg, args, { stdio: ["ignore", "ignore", "pipe"] });
    let stderr = "";
    child.stderr.on("data", chunk => { stderr += chunk.toString(); });
    child.on("error", reject);
    child.on("close", code => code === 0 ? resolve() : reject(
      new Error("FFmpeg audio mixer failed: " + stderr.slice(-1600))
    ));
  });
}

/**
 * Mixes dialogue with an original, procedurally synthesized low-volume music bed.
 * No third-party recording or unlicensed music is downloaded or embedded.
 */
export async function mixSceneAudio(
  voicePath: string | null,
  durationSeconds: number,
  outputPath: string,
  options: { musicEnabled?: boolean; soundNotes?: string[] } = {}
) {
  const duration = Math.max(1, Number(durationSeconds) || 1);
  const musicEnabled = options.musicEnabled !== false;
  const soundNotes = options.soundNotes ?? [];
  const inputs: string[] = [];
  const filters: string[] = [];
  let index = 0;

  if (voicePath) {
    inputs.push("-i", voicePath);
    filters.push("[0:a]aresample=22050,asetpts=PTS-STARTPTS[voice]");
    index = 1;
  }

  if (musicEnabled) {
    const music = [
      "0.035*sin(2*PI*261.63*t)",
      "0.025*sin(2*PI*329.63*t)",
      "0.022*sin(2*PI*392.00*t)",
      "0.012*sin(2*PI*523.25*t)"
    ].join("+");
    inputs.push("-f", "lavfi", "-i", `aevalsrc=${music}:s=22050:d=${duration}`);
    filters.push(`[${index}:a]volume=0.72,afade=t=in:st=0:d=1.5,afade=t=out:st=${Math.max(0,duration-1.8)}:d=1.8[music]`);
    index++;
  }

  if (soundNotes.length) {
    const period = Math.max(2, duration / Math.min(soundNotes.length, 8));
    const fx = `0.055*sin(2*PI*880*t)*lt(mod(t\\,${period})\\,0.16)`;
    inputs.push("-f", "lavfi", "-i", `aevalsrc=${fx}:s=22050:d=${duration}`);
    filters.push(`[${index}:a]volume=0.55[fx]`);
    index++;
  }

  const labels = [
    ...(voicePath ? ["[voice]"] : []),
    ...(musicEnabled ? ["[music]"] : []),
    ...(soundNotes.length ? ["[fx]"] : [])
  ];
  if (!labels.length) {
    await run(["-y", "-f", "lavfi", "-i", `anullsrc=r=22050:cl=mono:d=${duration}`, "-t", String(duration), outputPath]);
    return outputPath;
  }

  filters.push(`${labels.join("")}amix=inputs=${labels.length}:duration=longest:dropout_transition=1,loudnorm=I=-16:LRA=11:TP=-1.5,apad,atrim=0:${duration}[mixed]`);
  const args = ["-y", ...inputs, "-filter_complex", filters.join(";"), "-map", "[mixed]", "-t", String(duration), "-c:a", "pcm_s16le", outputPath];
  await run(args);
  await fs.stat(outputPath);
  return outputPath;
}
