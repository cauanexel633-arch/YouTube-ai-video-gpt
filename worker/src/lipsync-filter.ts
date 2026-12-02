import type { MouthCue } from "../../src/lib/lipsync";
type SpeakerCue = MouthCue & { speaker?: string };
export function buildLipSyncFilter(baseFilter: string, cues: SpeakerCue[], speakers: string[]) {
  const overlays = cues.slice(0, 300).flatMap(cue => {
    if (cue.value === "A" || cue.value === "X") return [];
    const speakerIndex = speakers.indexOf(cue.speaker ?? "");
    if (speakerIndex < 0 || speakerIndex > 3) return [];
    const dimensions: Record<string, [number, number]> = { B:[30,7], C:[38,13], D:[46,20], E:[36,17], F:[30,7], G:[40,14], H:[44,18] };
    const [w,h] = dimensions[cue.value] ?? [34,10];
    const x = 300 + speakerIndex * 390 - Math.round(w/2);
    const start = Math.max(0, Number(cue.start)||0).toFixed(3);
    const end = Math.max(Number(cue.end)||0, Number(cue.start)+0.03).toFixed(3);
    return ["drawbox=x="+x+":y=648:w="+w+":h="+h+":color=black@0.96:t=fill:enable='between(t\\,"+start+"\\,"+end+")'"];
  });
  const marker="format=yuv420p";const position=baseFilter.indexOf(marker);if(position<0)return baseFilter;return baseFilter.slice(0,position)+(overlays.length?overlays.join(",")+",":"")+baseFilter.slice(position);
}