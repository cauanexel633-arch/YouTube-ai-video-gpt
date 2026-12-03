import { z } from "zod";
import { askJSON } from "./ai";
import type { EpisodeRequest, EpisodePlan } from "./types";
import { gatherEducationalReferences } from "./research";
import { withSkills } from "./skill-registry";

export type AgentName = "Pesquisador" | "Roteirista" | "Produtor" | "Diretor de Arte" | "Designer de Personagens" | "Cenógrafo" | "Animador 2D" | "Auditor de Qualidade";
const model = (key: string) => process.env["OPENROUTER_MODEL_" + key];
const asText = (value: unknown, fallback = ""): string => {
  if (typeof value === "string") return value.trim() || fallback;
  if (typeof value === "number" || typeof value === "boolean") return String(value);
  if (value && typeof value === "object") {
    const item = value as Record<string, unknown>;
    return asText(item.text ?? item.description ?? item.claim ?? item.fact ?? item.title ?? item.name ?? item.value, fallback);
  }
  return fallback;
};
const asArray = (value: unknown): unknown[] => Array.isArray(value) ? value : value == null ? [] : [value];
const asStrings = (value: unknown): string[] => asArray(value).map((item) => asText(item)).filter(Boolean);
const asRecord = (value: unknown): Record<string, unknown> => value && typeof value === "object" && !Array.isArray(value) ? value as Record<string, unknown> : {};
const asGuideRecord = (value: unknown, names: string[]): Record<string, string> => {
  if (Array.isArray(value)) return Object.fromEntries(value.map((item, index) => {
    const entry = asRecord(item);
    const key = asText(entry.name ?? entry.character ?? entry.location ?? entry.title, names[index] ?? `item_${index + 1}`);
    return [key, asText(entry.description ?? entry.guide ?? entry.style ?? entry.visual_direction ?? item)];
  }));
  return Object.fromEntries(Object.entries(asRecord(value)).map(([key, item]) => [key, asText(item)]));
};

async function askValidated<T>(system: string, user: string, modelName: string | undefined, schema: z.ZodType<T>, agent: string): Promise<T> {
  let lastIssue = "formato inválido";
  for (let attempt = 0; attempt < 2; attempt++) {
    const prompt = attempt === 0 ? user : user + "\n\nCORRIJA SUA RESPOSTA ANTERIOR. Ela não passou na validação: " + lastIssue + ". Retorne somente JSON válido com todos os campos e arrays obrigatórios.";
    const raw = await askJSON<unknown>(system, prompt, modelName);
    const parsed = schema.safeParse(raw);
    if (parsed.success) return parsed.data;
    lastIssue = parsed.error.issues.slice(0, 8).map((issue) => issue.path.join(".") + ": " + issue.message).join("; ");
  }
  throw new Error("Resposta inválida do agente " + agent + ": " + lastIssue);
}

const researchSchema = z.preprocess((raw) => {
  const value = asRecord(raw);
  const references = asArray(value.educational_references);
  const sources = asArray(value.research_sources);
  return {
    facts_to_verify: asStrings(value.facts_to_verify),
    educational_references: references.map((item) => {
      const ref = asRecord(item);
      const url = ref.source_url ?? ref.url;
      return { claim: asText(ref.claim ?? ref.text ?? ref.fact ?? item), source_url: typeof url === "string" && url.trim() ? url : null };
    }),
    safety_considerations: asStrings(value.safety_considerations),
    research_sources: sources.map((item) => {
      const source = asRecord(item);
      return typeof item === "string"
        ? { title: "Fonte fornecida pela pesquisa", url: "", extract: item }
        : { title: asText(source.title ?? source.name, "Fonte de pesquisa"), url: asText(source.url ?? source.source_url), extract: asText(source.extract ?? source.snippet ?? source.description ?? source.text) };
    })
  };
}, z.object({
  facts_to_verify: z.array(z.string()),
  educational_references: z.array(z.object({ claim: z.string(), source_url: z.string().nullable() })),
  safety_considerations: z.array(z.string()),
  research_sources: z.array(z.object({ title: z.string(), url: z.string(), extract: z.string() }))
}));
const writerSchema = z.object({ title: z.string(), synopsis: z.string(), scenes: z.array(z.object({ number: z.number(), duration_seconds: z.number(), setting: z.string(), action: z.string(), dialogue: z.array(z.object({ speaker: z.string(), text: z.string(), emotion: z.string() })) })) });
const artSchema = z.preprocess((raw) => {
  const value = asRecord(raw);
  return {
    visual_style: asText(value.visual_style ?? value.style, "Animação 2D infantil original"),
    palette: asStrings(value.palette),
    composition_rules: asStrings(value.composition_rules ?? value.composition),
    character_style_guides: asGuideRecord(value.character_style_guides ?? value.characters, []),
    location_style_guides: asGuideRecord(value.location_style_guides ?? value.locations, [])
  };
}, z.object({ visual_style: z.string(), palette: z.array(z.string()), composition_rules: z.array(z.string()), character_style_guides: z.record(z.string()), location_style_guides: z.record(z.string()) }));
const characterSchema = z.preprocess((raw) => {
  const value = Array.isArray(raw) ? { characters: raw } : asRecord(raw);
  return { characters: asArray(value.characters).map((item, index) => {
    const character = asRecord(item);
    const name = asText(character.name, `Personagem ${index + 1}`);
    return {
      name, silhouette: asText(character.silhouette ?? character.visual_identity ?? character.appearance, "Silhueta simples e reconhecível"),
      palette: asStrings(character.palette), proportions: asText(character.proportions, "Proporções estilizadas adequadas à animação 2D"),
      expressions: asStrings(character.expressions).length ? asStrings(character.expressions) : ["neutro", "feliz", "triste", "surpreso"],
      articulated_parts: asStrings(character.articulated_parts ?? character.parts),
      bones: asArray(character.bones).map((bone) => { const b = asRecord(bone); const pivot = asRecord(b.pivot); return { name: asText(b.name, "root"), parent: b.parent == null ? null : asText(b.parent), pivot: { x: Number(pivot.x) || 0, y: Number(pivot.y) || 0 } }; }),
      mouth_visemes: asStrings(character.mouth_visemes).length ? asStrings(character.mouth_visemes) : ["rest", "A", "E", "O"],
      voice_profile: asText(character.voice_profile ?? character.voice_description, "Voz clara, expressiva e adequada ao personagem")
    };
  }) };
}, z.object({ characters: z.array(z.object({ name: z.string(), silhouette: z.string(), palette: z.array(z.string()), proportions: z.string(), expressions: z.array(z.string()), articulated_parts: z.array(z.string()), bones: z.array(z.object({ name: z.string(), parent: z.string().nullable(), pivot: z.object({ x: z.number(), y: z.number() }) })), mouth_visemes: z.array(z.string()), voice_profile: z.string() })) }));
const sceneSchema = z.preprocess((raw) => {
  const value = Array.isArray(raw) ? { scenes: raw } : asRecord(raw);
  return { scenes: asArray(value.scenes).map((item, index) => {
    const scene = asRecord(item);
    return {
      number: Number(scene.number) || index + 1, background_description: asText(scene.background_description ?? scene.background ?? scene.setting),
      props: asStrings(scene.props), layers: asStrings(scene.layers), camera: asText(scene.camera, "Plano geral"), actions: asArray(scene.actions).map((action) => { const a = asRecord(action); return { character: asText(a.character), action: asText(a.action), start_seconds: Number(a.start_seconds) || 0, duration_seconds: Number(a.duration_seconds) || 1 }; }),
      animation_tracks: asArray(scene.animation_tracks).map((track) => { const t = asRecord(track); return { target: asText(t.target), property: asText(t.property), keyframes: asArray(t.keyframes).map((frame) => { const f = asRecord(frame); return { time: Number(f.time) || 0, value: Number(f.value) || 0, interpolation: f.interpolation === "ease_in_out" ? "ease_in_out" as const : "linear" as const }; }) }; })
    };
  }) };
}, z.object({ scenes: z.array(z.object({ number: z.number(), background_description: z.string(), props: z.array(z.string()), layers: z.array(z.string()), camera: z.string(), actions: z.array(z.object({ character: z.string(), action: z.string(), start_seconds: z.number(), duration_seconds: z.number() })), animation_tracks: z.array(z.object({ target: z.string(), property: z.string(), keyframes: z.array(z.object({ time: z.number(), value: z.number(), interpolation: z.enum(["linear", "ease_in_out"]) })) })) })) }));
const qualitySchema = z.preprocess((raw) => {
  const value = asRecord(raw);
  const rawIssues = asArray(value.issues ?? value.findings ?? value.problems);
  const issues = rawIssues.map((item) => {
    const issue = asRecord(item);
    const severity = asText(issue.severity ?? issue.level, "warning").toLowerCase();
    return {
      severity: severity === "blocking" || severity === "critical" || severity === "high" ? "blocking" as const : "warning" as const,
      category: asText(issue.category ?? issue.area, "auditoria"),
      description: asText(issue.description ?? issue.message ?? issue.issue ?? item, "Item sinalizado para revisão humana")
    };
  });
  if (typeof value.passed !== "boolean" && typeof value.approved !== "boolean" && issues.length === 0) {
    issues.push({ severity: "warning" as const, category: "auditoria-incompleta", description: "O agente não informou passed nem issues; aprovação humana obrigatória." });
  }
  const passed = typeof value.passed === "boolean" ? value.passed : typeof value.approved === "boolean" ? value.approved : false;
  return { passed, issues, human_approval_required: true };
}, z.object({ passed: z.boolean(), issues: z.array(z.object({ severity: z.enum(["blocking", "warning"]), category: z.string(), description: z.string() })), human_approval_required: z.literal(true) }));
const producerSchema = z.preprocess((raw) => {
  const value = asRecord(raw);
  return {
    production_stages: asArray(value.production_stages ?? value.stages).map((item, index) => { const stage = asRecord(item); return { stage: asText(stage.stage ?? stage.name ?? item, `Etapa ${index + 1}`), dependencies: asStrings(stage.dependencies), estimated_effort: asText(stage.estimated_effort ?? stage.duration ?? stage.effort, "A estimar") }; }),
    reusable_assets: asStrings(value.reusable_assets), risk_register: asStrings(value.risk_register ?? value.risks),
    cost_policy: asText(value.cost_policy, "Priorizar ferramentas gratuitas e assets reutilizáveis"),
    render_profile: (() => { const p = asRecord(value.render_profile); return { width: Number(p.width) || 1920, height: Number(p.height) || 1080, fps: Number(p.fps) || 30 }; })()
  };
}, z.object({ production_stages: z.array(z.object({ stage: z.string(), dependencies: z.array(z.string()), estimated_effort: z.string() })), reusable_assets: z.array(z.string()), risk_register: z.array(z.string()), cost_policy: z.string(), render_profile: z.object({ width: z.number(), height: z.number(), fps: z.number() }) }));
const audioSchema = z.preprocess((raw) => {
  const value = asRecord(raw);
  return {
    voice_cast: asArray(value.voice_cast).map((item) => { const voice = asRecord(item); return { character: asText(voice.character ?? voice.name, "Narrador"), voice_description: asText(voice.voice_description ?? voice.description ?? voice.voice, "Voz clara, acolhedora e adequada à idade"), emotion_range: asText(voice.emotion_range ?? voice.emotions, "Alegria, curiosidade, surpresa e tranquilidade") }; }),
    music_cues: asArray(value.music_cues).map((item) => { const cue = asRecord(item); return { scene_number: Number(cue.scene_number) || 1, purpose: asText(cue.purpose ?? cue.description, "Acompanhar a emoção da cena"), license_requirement: "original-or-licensed" as const }; }),
    sound_effects: asArray(value.sound_effects).map((item) => { const effect = asRecord(item); return { scene_number: Number(effect.scene_number) || 1, effect: asText(effect.effect ?? effect.description ?? item), license_requirement: "original-or-licensed" as const }; }),
    mixing_notes: asStrings(value.mixing_notes ?? value.notes)
  };
}, z.object({ voice_cast: z.array(z.object({ character: z.string(), voice_description: z.string(), emotion_range: z.string() })), music_cues: z.array(z.object({ scene_number: z.number(), purpose: z.string(), license_requirement: z.literal("original-or-licensed") })), sound_effects: z.array(z.object({ scene_number: z.number(), effect: z.string(), license_requirement: z.literal("original-or-licensed") })), mixing_notes: z.array(z.string()) }));

export async function runResearcher(input: EpisodeRequest) {
  const sources = await gatherEducationalReferences(input.theme);
  return askValidated(await withSkills(["Pesquisador"], "Você é pesquisador de conteúdo infantil. Use somente os trechos e URLs fornecidos como evidência. Não invente fontes. Separe fatos verificados de pontos que precisam de checagem adicional."), JSON.stringify({ input, sources }), model("RESEARCHER"), researchSchema, "Pesquisador");
}
export async function runWriter(input: EpisodeRequest, research: unknown) {
  return askValidated(await withSkills(["Roteirista"], "Você é roteirista de animação infantil original em português brasileiro, criando episódios curtos para um canal de vídeo viral. Regras obrigatórias: (1) O título do episódio é um gancho: uma frase curta e curiosa (até 6 palavras) que aparece na tela nos primeiros 3 segundos. (2) Cenas curtas, de 3 a 6 segundos, com ação clara e uma mudança visual a cada corte. (3) Falas curtas: uma ideia por fala, até 15 palavras, com emoção explícita. (4) Retenção: a cada cena acontece algo novo (descoberta, reviravolta, surpresa ou piada). (5) Feche com uma resolução satisfatória e um convite curto ao público. (6) Narrativa apropriada à idade, sem personagens protegidos, sem medo excessivo e sem conteúdo enganoso."), JSON.stringify({ input, research }), model("WRITER"), writerSchema, "Roteirista");
}
export async function runArtDirector(plan: EpisodePlan) {
  return askValidated(await withSkills(["Diretor de Arte"], "Você é diretor de arte 2D. Preserve consistência visual e originalidade."), JSON.stringify({ plan, expected_character_names: plan.characters.map((c) => c.name), expected_location_names: plan.locations.map((l) => l.name) }), model("ART"), artSchema, "Diretor de Arte");
}
export async function runCharacterDesigner(plan: EpisodePlan) {
  return askValidated(await withSkills(["Designer de Personagens"], "Você cria personagens infantis originais preparados para animação cut-out 2D. Não imite obras existentes."), JSON.stringify({ characters: plan.characters }), model("CHARACTERS"), characterSchema, "Designer de Personagens");
}
export async function runSceneDesigner(plan: EpisodePlan) {
  return askValidated(await withSkills(["Cenógrafo", "Animador 2D"], "Você converte roteiro em manifestos de cena 2D animáveis."), JSON.stringify({ scenes: plan.scenes }), model("SCENES"), sceneSchema, "Cenógrafo e Animador 2D");
}
export async function runQualityAuditor(plan: EpisodePlan) {
  return askValidated(await withSkills(["Auditor de Qualidade"], "Audite conteúdo infantil: segurança, originalidade, coerência, educação e direitos. Nunca dispense aprovação humana."), JSON.stringify(plan), model("AUDITOR"), qualitySchema, "Auditor de Qualidade");
}
export async function runProducer(input: EpisodeRequest, plan: EpisodePlan) {
  return askValidated(await withSkills(["Produtor"], "Você é produtor audiovisual. Planeje dependências, reutilização de assets e riscos. Priorize ferramentas locais e gratuitas; não invente custos nem disponibilidade."), JSON.stringify({ input, plan }), model("PRODUCER"), producerSchema, "Produtor");
}
export async function runAudioDirector(plan: EpisodePlan) {
  return askValidated(await withSkills(["Diretor de Áudio", "Música e Efeitos"], "Você planeja vozes, música e efeitos sonoros para desenho infantil. Não recomende uso de áudio protegido sem licença."), JSON.stringify({ plan, expected_characters: plan.characters.map((c) => c.name) }), model("AUDIO"), audioSchema, "Diretor de Áudio");
}
