import { spawn } from "node:child_process";
import { spriteRootX, spriteRootY } from "./scene-layout";
type Track = { target:string; property:string; keyframes:{time:number;value:number;interpolation?:string}[] };
function expression(track:Track|undefined,fallback:number){
 const keys=(track?.keyframes??[]).filter(k=>Number.isFinite(k.time)&&Number.isFinite(k.value)).slice().sort((a,b)=>a.time-b.time);
 if(!keys.length)return String(fallback);
 let expr=String(keys[keys.length-1].value);
 for(let i=keys.length-2;i>=0;i--){const a=keys[i],b=keys[i+1],span=Math.max(0.001,b.time-a.time);const raw="(t-"+String(a.time)+")/"+String(span);const progress=a.interpolation==="ease_in_out"?"("+raw+")*("+raw+")*(3-2*("+raw+"))":raw;const segment=String(a.value)+"+("+String(b.value-a.value)+")*"+progress;expr="if(lt(t\\,"+String(b.time)+")\\,"+segment+"\\,"+expr+")";}
 return "if(lt(t\\,"+String(keys[0].time)+")\\,"+String(keys[0].value)+"\\,"+expr+")";
}
function trackFor(tracks:Track[],target:string,property:string){return tracks.find(track=>track.target===target&&track.property===property)}
function run(bin:string,args:string[]){return new Promise<void>((resolve,reject)=>{const child=spawn(bin,args,{stdio:["ignore","ignore","pipe"]});let stderr="";child.stderr.on("data",chunk=>stderr+=chunk.toString());child.on("error",reject);child.on("close",code=>code===0?resolve():reject(new Error("FFmpeg animation render failed: "+stderr.slice(-1800))))})}
export async function renderAnimatedScene(input:{ffmpeg:string;background:string;audio:string;spritePaths?:string[];spriteSequencePatterns?:string[];spriteSequenceFps?:number;speakers:string[];tracks:Track[];duration:number;frames:number;width:number;height:number;fps:number;output:string}){
 const args=["-y","-loop","1","-i",input.background,"-i",input.audio];
 input.speakers.forEach((_,index)=>{const sequence=input.spriteSequencePatterns?.[index];if(sequence)args.push("-framerate",String(input.spriteSequenceFps??input.fps),"-start_number","1","-i",sequence);else args.push("-loop","1","-i",input.spritePaths?.[index]??"")});
 const graph=["[0:v]zoompan=z='if(lt(on,12),1.14-0.14*on/12,min(1+0.0004*on,1.08))':d="+input.frames+":s="+input.width+"x"+input.height+":fps="+input.fps+"[bg]"];
 let previous="bg";
 input.speakers.forEach((speaker,index)=>{
  const source=2+index,xTrack=trackFor(input.tracks,speaker,"x"),yTrack=trackFor(input.tracks,speaker,"y"),rotation=trackFor(input.tracks,speaker,"rotation");
  const x="("+expression(xTrack,spriteRootX(index,input.speakers.length,input.width,input.height))+")*2-110",y="("+expression(yTrack,spriteRootY(input.width,input.height))+")*2-160";
  graph.push("["+source+":v]format=rgba,rotate=angle='"+expression(rotation,0)+"*PI/180':ow=rotw(iw):oh=roth(ih):c=none[sprite"+index+"]");
  const next="layer"+index;graph.push("["+previous+"][sprite"+index+"]overlay=x='"+x+"':y='"+y+"':shortest=1["+next+"]");previous=next;
 });
 graph.push("["+previous+"]format=yuv420p[vfinal]");
 args.push("-filter_complex",graph.join(";"),"-map","[vfinal]","-map","1:a","-af","apad","-t",String(input.duration),"-r",String(input.fps),"-c:v","libx264","-preset","veryfast","-crf","23","-c:a","aac","-b:a","128k","-shortest",input.output);
 await run(input.ffmpeg,args);
}
