import type { MouthCue } from "../../src/lib/lipsync";
type SpeakerCue = MouthCue & { speaker?: string };
type Track = { target:string; property:string; keyframes:{time:number;value:number;interpolation?:string}[] };
function expression(track:Track|undefined,fallback:number){
 const keys=(track?.keyframes??[]).filter(k=>Number.isFinite(k.time)&&Number.isFinite(k.value)).slice().sort((a,b)=>a.time-b.time);
 if(!keys.length)return String(fallback);
 let result=String(keys[keys.length-1].value);
 for(let i=keys.length-2;i>=0;i--){const a=keys[i],b=keys[i+1],span=Math.max(.001,b.time-a.time),raw="(t-"+a.time+")/"+span,progress=a.interpolation==="ease_in_out"?"("+raw+")*("+raw+")*(3-2*("+raw+"))":raw,segment=a.value+"+("+(b.value-a.value)+")*"+progress;result="if(lt(t\\,"+b.time+")\\,"+segment+"\\,"+result+")";}
 return "if(lt(t\\,"+keys[0].time+")\\,"+keys[0].value+"\\,"+result+")";
}
export function buildLipSyncFilter(baseFilter:string,cues:SpeakerCue[],speakers:string[],tracks:Track[]=[]){
 const overlays=cues.slice(0,300).flatMap(cue=>{
  if(cue.value==="A"||cue.value==="X")return[];
  const index=speakers.indexOf(cue.speaker??"");if(index<0||index>3)return[];
  const dimensions:Record<string,[number,number]>={B:[30,7],C:[38,13],D:[46,20],E:[36,17],F:[30,7],G:[40,14],H:[44,18]};
  const [w,h]=dimensions[cue.value]??[34,10];
  const xTrack=tracks.find(t=>t.target===cue.speaker&&t.property==="x");
  const yTrack=tracks.find(t=>t.target===cue.speaker&&t.property==="y");
  const x="("+expression(xTrack,240+index*240)+")*2-"+(w/2);
  const y="("+expression(yTrack,310)+")*2-20-"+(h/2);
  const start=Math.max(0,Number(cue.start)||0).toFixed(3),end=Math.max(Number(cue.end)||0,Number(cue.start)+.03).toFixed(3);
  return["drawbox=x='"+x+"':y='"+y+"':w="+w+":h="+h+":color=black@0.96:t=fill:enable='between(t\\,"+start+"\\,"+end+")'"];
 });
 const marker="format=yuv420p",position=baseFilter.indexOf(marker);
 if(position<0)return baseFilter;
 return baseFilter.slice(0,position)+(overlays.length?overlays.join(",")+",":"")+baseFilter.slice(position);
}