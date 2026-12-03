import {z} from "zod";
import {askJSON} from "./ai";
import type {EpisodeRequest,EpisodePlan} from "./types";
import {gatherEducationalReferences} from "./research";
import {withSkills} from "./skill-registry";

export type AgentName="Pesquisador"|"Roteirista"|"Produtor"|"Diretor de Arte"|"Designer de Personagens"|"Cenógrafo"|"Animador 2D"|"Auditor de Qualidade";
const model=(key:string)=>process.env["OPENROUTER_MODEL_"+key];

async function askValidated<T>(system:string,user:string,modelName:string|undefined,schema:z.ZodType<T>,agent:string):Promise<T>{
  let lastIssue="formato inválido";
  for(let attempt=0;attempt<2;attempt++){
    const prompt=attempt===0?user:user+"\n\nCORRIJA SUA RESPOSTA ANTERIOR. Ela não passou na validação: "+lastIssue+". Retorne somente JSON válido com todos os campos e arrays obrigatórios.";
    const raw=await askJSON<unknown>(system,prompt,modelName);
    const parsed=schema.safeParse(raw);
    if(parsed.success)return parsed.data;
    lastIssue=parsed.error.issues.slice(0,8).map(issue=>issue.path.join(".")+": "+issue.message).join("; ");
  }
  throw new Error("Resposta inválida do agente "+agent+": "+lastIssue);
}

const asText=(value:unknown):string=>{if(typeof value==="string")return value;if(value==null)return "";if(typeof value==="number"||typeof value==="boolean")return String(value);if(typeof value==="object"){const o=value as Record<string,unknown>;return String(o.text??o.fact??o.claim??o.description??o.title??o.name??JSON.stringify(value))}return String(value)};
const researchSchema=z.preprocess((value:any)=>{
  const v=value&&typeof value==="object"?value:{};
  const refs=Array.isArray(v.educational_references)?v.educational_references:[];
  const sources=Array.isArray(v.research_sources)?v.research_sources:[];
  return {
    facts_to_verify:(Array.isArray(v.facts_to_verify)?v.facts_to_verify:[]).map(asText),
    educational_references:refs.map((x:any)=>({claim:asText(x?.claim??x?.text??x?.fact??x),source_url:typeof (x?.source_url??x?.url)==="string"?(x.source_url??x.url):null})),
    safety_considerations:(Array.isArray(v.safety_considerations)?v.safety_considerations:[]).map(asText),
    research_sources:sources.map((x:any)=>typeof x==="string"?({title:"Fonte de pesquisa",url:"",extract:x}):({title:asText(x?.title??x?.name??"Fonte"),url:asText(x?.url??x?.source_url??""),extract:asText(x?.extract??x?.snippet??x?.description??x?.text??"")}))
  };
},z.object({
  facts_to_verify:z.array(z.string()),
  educational_references:z.array(z.object({claim:z.string(),source_url:z.string().nullable()})),
  safety_considerations:z.array(z.string()),
  research_sources:z.array(z.object({title:z.string(),url:z.string(),extract:z.string()}))
}));
const writerSchema=z.object({title:z.string(),synopsis:z.string(),scenes:z.array(z.object({number:z.number(),duration_seconds:z.number(),setting:z.string(),action:z.string(),dialogue:z.array(z.object({speaker:z.string(),text:z.string(),emotion:z.string()}))}))});
const artSchema=z.object({visual_style:z.string(),palette:z.array(z.string()),composition_rules:z.array(z.string()),character_style_guides:z.record(z.string()),location_style_guides:z.record(z.string())});
const characterSchema=z.object({characters:z.array(z.object({name:z.string(),silhouette:z.string(),palette:z.array(z.string()),proportions:z.string(),expressions:z.array(z.string()),articulated_parts:z.array(z.string()),bones:z.array(z.object({name:z.string(),parent:z.string().nullable(),pivot:z.object({x:z.number(),y:z.number()})})),mouth_visemes:z.array(z.string()),voice_profile:z.string()}))});
const sceneSchema=z.object({scenes:z.array(z.object({number:z.number(),background_description:z.string(),props:z.array(z.string()),layers:z.array(z.string()),camera:z.string(),actions:z.array(z.object({character:z.string(),action:z.string(),start_seconds:z.number(),duration_seconds:z.number()})),animation_tracks:z.array(z.object({target:z.string(),property:z.string(),keyframes:z.array(z.object({time:z.number(),value:z.number(),interpolation:z.enum(["linear","ease_in_out"])}))}))}))});
const qualitySchema=z.object({passed:z.boolean(),issues:z.array(z.object({severity:z.enum(["blocking","warning"]),category:z.string(),description:z.string()})),human_approval_required:z.literal(true)});
const producerSchema=z.object({production_stages:z.array(z.object({stage:z.string(),dependencies:z.array(z.string()),estimated_effort:z.string()})),reusable_assets:z.array(z.string()),risk_register:z.array(z.string()),cost_policy:z.string(),render_profile:z.object({width:z.number(),height:z.number(),fps:z.number()})});
const audioSchema=z.object({voice_cast:z.array(z.object({character:z.string(),voice_description:z.string(),emotion_range:z.string()})),music_cues:z.array(z.object({scene_number:z.number(),purpose:z.string(),license_requirement:z.literal("original-or-licensed")})),sound_effects:z.array(z.object({scene_number:z.number(),effect:z.string(),license_requirement:z.literal("original-or-licensed")})),mixing_notes:z.array(z.string())});

export async function runResearcher(input:EpisodeRequest){const sources=await gatherEducationalReferences(input.theme);return askValidated(await withSkills(["Pesquisador"],"Você é pesquisador de conteúdo infantil. Use somente os trechos e URLs fornecidos como evidência. Não invente fontes. Separe fatos verificados de pontos que precisam de checagem adicional."),JSON.stringify({input,sources}),model("RESEARCHER"),researchSchema,"Pesquisador")}
export async function runWriter(input:EpisodeRequest,research:unknown){return askValidated(await withSkills(["Roteirista"],"Você é roteirista de animação infantil original em português brasileiro. Gere narrativa apropriada à idade e sem personagens protegidos."),JSON.stringify({input,research}),model("WRITER"),writerSchema,"Roteirista")}
export async function runArtDirector(plan:EpisodePlan){return askValidated(await withSkills(["Diretor de Arte"],"Você é diretor de arte 2D. Preserve consistência visual e originalidade."),JSON.stringify(plan),model("ART"),artSchema,"Diretor de Arte")}
export async function runCharacterDesigner(plan:EpisodePlan){return askValidated(await withSkills(["Designer de Personagens"],"Você cria personagens infantis originais preparados para animação cut-out 2D. Não imite obras existentes."),JSON.stringify(plan.characters),model("CHARACTERS"),characterSchema,"Designer de Personagens")}
export async function runSceneDesigner(plan:EpisodePlan){return askValidated(await withSkills(["Cenógrafo","Animador 2D"],"Você converte roteiro em manifestos de cena 2D animáveis."),JSON.stringify(plan.scenes),model("SCENES"),sceneSchema,"Cenógrafo e Animador 2D")}
export async function runQualityAuditor(plan:EpisodePlan){return askValidated(await withSkills(["Auditor de Qualidade"],"Audite conteúdo infantil: segurança, originalidade, coerência, educação e direitos. Nunca dispense aprovação humana."),JSON.stringify(plan),model("AUDITOR"),qualitySchema,"Auditor de Qualidade")}
export async function runProducer(input:EpisodeRequest,plan:EpisodePlan){return askValidated(await withSkills(["Produtor"],"Você é produtor audiovisual. Planeje dependências, reutilização de assets e riscos. Priorize ferramentas locais e gratuitas; não invente custos nem disponibilidade."),JSON.stringify({input,plan}),model("PRODUCER"),producerSchema,"Produtor")}
export async function runAudioDirector(plan:EpisodePlan){return askValidated(await withSkills(["Diretor de Áudio","Música e Efeitos"],"Você planeja vozes, música e efeitos sonoros para desenho infantil. Não recomende uso de áudio protegido sem licença."),JSON.stringify(plan),model("AUDIO"),audioSchema,"Diretor de Áudio")}
