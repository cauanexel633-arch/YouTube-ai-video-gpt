// Legendas queimadas no episódio: estilo de canal de vídeo curto.
// - Gancho: o título da cena 1 aparece em destaque nos primeiros segundos.
// - Legenda palavra por palavra, em blocos de até 4 palavras, com a palavra falada destacada.
// O tempo de cada palavra é estimado pelo tamanho das palavras dentro do tempo da cena
// (aproximação: o Rhubarb alinha fonemas, não palavras).
import { spawn } from "node:child_process";
import { promises as fs } from "node:fs";
import path from "node:path";
import { isVertical } from "./scene-layout";

export type CaptionScene = { number: number; dialogue: { speaker?: string; text?: string }[] };

const HOOK_SECONDS = 3;
const WORDS_PER_CARD = 4;
const LEAD_IN_SECONDS = 0.15;
const HIGHLIGHT = "&H66D1FF&"; // amarelo #FFD166 em ordem BGR do ASS
const WHITE = "&H00FFFFFF&";

const pad2 = (value: number) => String(value).padStart(2, "0");

export function assTime(seconds: number) {
  const cs = Math.max(0, Math.round(seconds * 100));
  return `${Math.floor(cs / 360000)}:${pad2(Math.floor(cs / 6000) % 60)}:${pad2(Math.floor(cs / 100) % 60)}.${pad2(cs % 100)}`;
}

// Remove caracteres que o ASS interpreta como tags e converte quebras de linha.
const assText = (text: string) => text.replace(/[{}\\]/g, "").replace(/\s+/g, " ").trim();

export function assDocument(width: number, height: number, events: string[]) {
  const vertical = isVertical(width, height);
  const font = process.env.CAPTION_FONT ?? "Arial";
  const captionSize = vertical ? 88 : 64;
  const hookSize = vertical ? 104 : 84;
  const captionMarginV = vertical ? 260 : 150; // acima da faixa inferior do cartão
  const hookMarginV = vertical ? 260 : 60;
  return [
    "[Script Info]",
    "ScriptType: v4.00+",
    `PlayResX: ${width}`,
    `PlayResY: ${height}`,
    "WrapStyle: 0",
    "ScaledBorderAndShadow: yes",
    "",
    "[V4+ Styles]",
    "Format: Name, Fontname, Fontsize, PrimaryColour, SecondaryColour, OutlineColour, BackColour, Bold, Italic, Underline, StrikeOut, ScaleX, ScaleY, Spacing, Angle, BorderStyle, Outline, Shadow, Alignment, MarginL, MarginR, MarginV, Encoding",
    `Style: Caption,${font},${captionSize},${WHITE},&H000000FF&,&H00000000&,&H80000000&,-1,0,0,0,100,100,0,0,1,7,2,2,60,60,${captionMarginV},1`,
    `Style: Hook,${font},${hookSize},${WHITE},&H000000FF&,&H00202020&,&H00000000&,-1,0,0,0,100,100,0,0,1,9,2,8,70,70,${hookMarginV},1`,
    "",
    "[Events]",
    "Format: Layer, Start, End, Style, Name, MarginL, MarginR, MarginV, Effect, Text",
    ...events,
  ].join("\n");
}

// Gera os eventos de legenda. `clipDurations[i]` é a duração real do clipe da cena i.
export function captionEvents(scenes: CaptionScene[], clipDurations: number[], hook = "") {
  const events: string[] = [];
  let offset = 0;
  scenes.forEach((scene, index) => {
    const duration = clipDurations[index] ?? 0;
    const lines = scene.dialogue.map((d) => assText(d.text ?? "")).filter(Boolean);
    const usable = Math.max(0, duration - LEAD_IN_SECONDS);
    const totalWords = lines.reduce((sum, line) => sum + line.split(" ").length, 0);
    let cursor = offset + LEAD_IN_SECONDS;

    // Gancho: aparece só nos primeiros segundos do episódio.
    if (index === 0 && hook.trim()) {
      const hookEnd = offset + Math.min(HOOK_SECONDS, duration);
      events.push(`Dialogue: 0,${assTime(offset)},${assTime(hookEnd)},Hook,,0,0,0,,${assText(hook)}`);
    }

    for (const line of lines) {
      const words = line.split(" ");
      const lineDuration = totalWords ? (usable * words.length) / totalWords : 0;
      const weights = words.map((w) => w.length + 1);
      const weightSum = weights.reduce((a, b) => a + b, 0);
      const starts: number[] = [];
      let wordCursor = cursor;
      words.forEach((_, i) => {
        starts.push(wordCursor);
        wordCursor += (lineDuration * weights[i]) / weightSum;
      });
      const lineEnd = wordCursor;

      for (let chunkStart = 0; chunkStart < words.length; chunkStart += WORDS_PER_CARD) {
        const chunk = words.slice(chunkStart, chunkStart + WORDS_PER_CARD);
        for (let k = 0; k < chunk.length; k++) {
          const wordIndex = chunkStart + k;
          const start = starts[wordIndex];
          const end = wordIndex + 1 < words.length ? starts[wordIndex + 1] : lineEnd;
          const text = chunk
            .map((word, j) => (j === k ? `{\\c${HIGHLIGHT}}${word}{\\c${WHITE}}` : word))
            .join(" ");
          events.push(`Dialogue: 1,${assTime(start)},${assTime(end)},Caption,,0,0,0,,${text}`);
        }
      }
      cursor = lineEnd;
    }
    offset += duration;
  });
  return events;
}

async function probeDuration(file: string, ffprobe: string) {
  return new Promise<number>((resolve, reject) => {
    const child = spawn(ffprobe, ["-v", "error", "-show_entries", "format=duration", "-of", "csv=p=0", file]);
    let out = "";
    child.stdout.on("data", (chunk) => (out += chunk.toString()));
    child.on("error", reject);
    child.on("close", (code) => (code === 0 ? resolve(Number(out.trim())) : reject(new Error("ffprobe falhou em " + file))));
  });
}

function runFfmpeg(bin: string, args: string[], cwd: string) {
  return new Promise<void>((resolve, reject) => {
    const child = spawn(bin, args, { cwd, stdio: ["ignore", "ignore", "pipe"] });
    let err = "";
    child.stderr.on("data", (chunk) => (err += chunk.toString()));
    child.on("error", reject);
    child.on("close", (code) => (code === 0 ? resolve() : reject(new Error("FFmpeg (legendas) terminou com código " + code + ": " + err.slice(-1500)))));
  });
}

// Queima as legendas no episódio final (re-codifica o vídeo; o áudio é copiado).
// Com captions desligadas, apenas move o arquivo para o destino.
export async function burnCaptions(input: {
  ffmpeg: string;
  ffprobe: string;
  input: string;
  output: string;
  dir: string;
  clips: string[];
  scenes: CaptionScene[];
  hook: string;
  width: number;
  height: number;
  enabled: boolean;
}) {
  if (!input.enabled) {
    await fs.rename(input.input, input.output);
    return;
  }
  const durations: number[] = [];
  for (const clip of input.clips) durations.push(await probeDuration(clip, input.ffprobe));
  const events = captionEvents(input.scenes, durations, input.hook);
  const assName = "captions.ass";
  await fs.writeFile(path.join(input.dir, assName), assDocument(input.width, input.height, events), "utf8");
  await runFfmpeg(
    input.ffmpeg,
    ["-y", "-i", input.input, "-vf", `ass=${assName}`, "-c:v", "libx264", "-preset", "medium", "-crf", "20", "-pix_fmt", "yuv420p", "-c:a", "copy", "-movflags", "+faststart", input.output],
    input.dir,
  );
}
