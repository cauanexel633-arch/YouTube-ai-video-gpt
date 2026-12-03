import { z } from "zod";
import { askJSON } from "./ai";
import type { EpisodeRequest, EpisodePlan } from "./types";
import { withSkills } from "./skill-registry";

const asText = (value: unknown, fallback = ""): string => {
  if (typeof value === "string") return value.trim() || fallback;
  if (typeof value === "number" || typeof value === "boolean") return String(value);
  if (value && typeof value === "object") {
    const item = value as Record<string, unknown>;
    return asText(item.description ?? item.text ?? item.name ?? item.title ?? item.value, fallback);
  }
  return fallback;
};
const asStringArray = (value: unknown): string[] => {
  if (Array.isArray(value)) return value.map((item) => asText(item)).filter(Boolean);
  if (typeof value === "string") return value.split(/[\n;•]+/).map((item) => item.trim()).filter(Boolean);
  return [];
};
const normalizePlan = (raw: unknown) => {
  const value = raw && typeof raw === "object" ? raw as Record<string, unknown> : {};
  const locations = Array.isArray(value.locations) ? value.locations.map((item, index) => {
    if (typeof item === "string") return { name: item, description: item };
    const location = item && typeof item === "object" ? item as Record<string, unknown> : {};
    return { name: asText(location.name ?? location.title, `Cenário ${index + 1}`), description: asText(location.description ?? location.visual_description ?? location.details, asText(location.name ?? location.title, `Cenário ${index + 1}`)) };
  }) : [];
  const scenes = Array.isArray(value.scenes) ? value.scenes.map((item, index) => {
    const scene = item && typeof item === "object" ? item as Record<string, unknown> : {};
    const dialogue = Array.isArray(scene.dialogue) ? scene.dialogue.map((line) => {
      const d = line && typeof line === "object" ? line as Record<string, unknown> : {};
      return { speaker: asText(d.speaker, "Narrador"), text: asText(d.text ?? d.line), emotion: asText(d.emotion, "neutro") };
    }) : [];
    return {
      number: Number(scene.number) || index + 1,
      title: asText(scene.title, `Cena ${index + 1}`),
      duration_seconds: Number(scene.duration_seconds ?? scene.duration) || 30,
      setting: asText(scene.setting ?? scene.location, locations[0]?.name ?? "Cenário principal"),
      action: asText(scene.action ?? scene.description),
      dialogue,
      visual_prompt: asText(scene.visual_prompt ?? scene.visual_description ?? scene.image_prompt, asText(scene.action ?? scene.description)),
      sound_notes: asStringArray(scene.sound_notes ?? scene.sound_design ?? scene.audio_notes)
    };
  }) : [];
  return {
    title: asText(value.title, "Episódio infantil"),
    logline: asText(value.logline ?? value.short_description, asText(value.synopsis)),
    synopsis: asText(value.synopsis ?? value.summary),
    educational_goals: asStringArray(value.educational_goals ?? value.learning_objectives),
    characters: Array.isArray(value.characters) ? value.characters.map((item, index) => {
      const c = item && typeof item === "object" ? item as Record<string, unknown> : {};
      return { name: asText(c.name, `Personagem ${index + 1}`), description: asText(c.description ?? c.role), personality: asText(c.personality ?? c.traits, "Amigável e curioso"), visual_identity: asText(c.visual_identity ?? c.appearance ?? c.visual_description), voice_direction: asText(c.voice_direction ?? c.voice, "Voz clara, acolhedora e expressiva") };
    }) : [],
    locations,
    scenes,
    safety_notes: asStringArray(value.safety_notes ?? value.safety_considerations)
  };
};
const schema = z.object({
  title: z.string(), logline: z.string(), synopsis: z.string(), educational_goals: z.array(z.string()),
  characters: z.array(z.object({ name: z.string(), description: z.string(), personality: z.string(), visual_identity: z.string(), voice_direction: z.string() })),
  locations: z.array(z.object({ name: z.string(), description: z.string() })),
  scenes: z.array(z.object({ number: z.number().int().positive(), title: z.string(), duration_seconds: z.number().positive(), setting: z.string(), action: z.string(), dialogue: z.array(z.object({ speaker: z.string(), text: z.string(), emotion: z.string() })), visual_prompt: z.string(), sound_notes: z.array(z.string()) })).max(24),
  safety_notes: z.array(z.string())
});
export async function planEpisode(input: EpisodeRequest, research?: unknown): Promise<EpisodePlan> {
  const system = await withSkills(["Diretor", "Roteirista"], "Você é o Agente Diretor de um estúdio de animação infantil. Crie histórias originais, seguras, educativas e adequadas à idade. Não copie personagens ou franquias. Responda somente JSON válido.");
  const raw = await askJSON<unknown>(system, JSON.stringify({ input, research, requirements: [
    "Escreva em português brasileiro.", "Crie Bíblia do Episódio com sinopse, objetivos educativos, personagens originais, cenários e cenas.",
    "Duração total das cenas deve corresponder à duração solicitada com tolerância de 5%.", "Diálogos naturais, emoções e descrições visuais concretas.",
    "No máximo 24 cenas nesta etapa.", "Sinalize fatos educativos que exigem verificação.",
    "Schema: title,logline,synopsis,educational_goals[],characters[{name,description,personality,visual_identity,voice_direction}],locations[{name,description}],scenes[{number,title,duration_seconds,setting,action,dialogue[{speaker,text,emotion}],visual_prompt,sound_notes[]}],safety_notes[]"
  ] }), process.env.OPENROUTER_MODEL_DIRECTOR ?? process.env.OPENROUTER_MODEL_WRITER);
  const normalized = normalizePlan(raw);
  const parsed = schema.safeParse(normalized);
  if (!parsed.success) throw Error("Plano inválido após normalização: " + parsed.error.message);
  const plan = parsed.data;
  const nums = plan.scenes.map((scene) => scene.number);
  if (new Set(nums).size !== nums.length) throw Error("Plano inválido: números de cena duplicados");
  const actual = plan.scenes.reduce((sum, scene) => sum + scene.duration_seconds, 0);
  const expected = input.duration_minutes * 60;
  if (Math.abs(actual - expected) > expected * .05) throw Error("Duração das cenas (" + actual + "s) diverge mais de 5% do pedido (" + expected + "s)");
  return plan;
}
