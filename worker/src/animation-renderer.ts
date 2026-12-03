import { spawn } from "node:child_process";
type Track = { target:string; property:string; keyframes:{time:number;value:number;interpolation?:string}[] };
type Cue = { start:number; end:number; value:string; speaker?:string };
type MouthOverlay={path:string;speaker:string;start:number;end:number};
function expression(track:Track|undefined,fallback:number){
 const keys=(track?.keyframes??[]).filter(k=>Number.isFinite(k.time)&&Number.isFinite(k.value)).slice().sort((a,b)=>a.time-b.time);
 if(!keys.length)return String(fallback);
 let expr=String(keys[keys.length-1].value);
 for(let i=keys.length-2;i>=0;i--){const a=keys[i],b=keys[i+1],span=Math.max(0.001,b.time-a.time);const raw="(t-"+String(a.time)+")/"+String(span);const progress=a.interpolation==="ease_in_out"?"("+raw+")*("+raw+")*(3-2*("+raw+"))":raw;const segment=String(a.value)+"+("+String(b.value-a.value)+")*"+progress;expr="if(lt(t\\,"+String(b.time)+")\\,"+segment+"\\,"+expr+")";}
 return "if(lt(t\\,"+String(keys[0].time)+")\\,"+String(keys[0].value)+"\\,"+expr+")";
}
function trackFor(tracks:Track[],target:string,property:string){return tracks.find(track=>track.target===target&&track.property===property)}
function run(bin:string,args:string[]){return new Promise<void>((resolve,reject)=>{const child=spawn(bin,args,{stdio:["ignore","ignore","pipe"]});let stderr="";child.stderr.on("data",chunk=>stderr+=chunk.toString());child.on("error",reject);child.on("close",code=>code===0?resolve():reject(new Error("FFmpeg animation render failed: "+stderr.slice(-1800))))})}
export async function renderAnimatedScene(input:{ffmpeg:string;background:string;audio:string;spritePaths?:string[];spriteSequencePatterns?:string[];spriteSequenceFps?:number;speakers:string[];tracks:Track[];cues:Cue[];mouthOverlays?:MouthOverlay[];duration:number;frames:number;width:number;height:number;fps:number;output:string}){
 const args=["-y","-loop","1","-i",input.background,"-i",input.audio];
 input.speakers.forEach((_,index)=>{const sequence=input.spriteSequencePatterns?.[index];if(sequence)args.push("-framerate",String(input.spriteSequenceFps??input.fps),"-start_number","1","-i",sequence);else args.push("-loop","1","-i",input.spritePaths?.[index]??"")});
 for(const mouth of input.mouthOverlays??[])args.push("-loop","1","-i",mouth.path);
 const graph=["[0:v]zoompan=z='min(zoom+0.0005,1.06)':d="+input.frames+":s="+input.width+"x"+input.height+":fps="+input.fps+"[bg]"];
 let previous="bg";
 input.speakers.forEach((speaker,index)=>{
  const source=2+index,xTrack=trackFor(input.tracks,speaker,"x"),yTrack=trackFor(input.tracks,speaker,"y"),rotation=trackFor(input.tracks,speaker,"rotation");
  const x="("+expression(xTrack,240+index*240)+")*2-110",y="("+expression(yTrack,310)+")*2-160";
  graph.push("["+source+":v]format=rgba,rotate=angle='"+expression(rotation,0)+"*PI/180':ow=rotw(iw):oh=roth(ih):c=none[sprite"+index+"]");
  const next="layer"+index;graph.push("["+previous+"][sprite"+index+"]overlay=x='"+x+"':y='"+y+"':shortest=1["+next+"]");previous=next;
 });
 (input.mouthOverlays??[]).forEach((mouth,index)=>{
  const speakerIndex=input.speakers.indexOf(mouth.speaker);if(speakerIndex<0)return;
  const source=2+input.speakers.length+index,speaker=mouth.speaker;
  const xTrack=trackFor(input.tracks,speaker,"x"),yTrack=trackFor(input.tracks,speaker,"y");
  const x="("+expression(xTrack,240+speakerIndex*240)+")*2-22";
  const y="("+expression(yTrack,310)+")*2-62";
  const next="mouth"+index;
  graph.push("["+source+":v]format=rgba[mouthsprite"+index+"]");
  graph.push("["+previous+"][mouthsprite"+index+"]overlay=x='"+x+"':y='"+y+"':enable='between(t\\,"+Math.max(0,mouth.start).toFixed(3)+"\\,"+Math.max(mouth.end,mouth.start+.025).toFixed(3)+")':shortest=1["+next+"]");
  previous=next;
 });
 graph.push("["+previous+"]format=yuv420p[vfinal]");
 args.push("-filter_complex",graph.join(";"),"-map","[vfinal]","-map","1:a","-af","apad","-t",String(input.duration),"-r",String(input.fps),"-c:v","libx264","-preset","veryfast","-crf","23","-c:a","aac","-b:a","128k","-shortest",input.output);
 await run(input.ffmpeg,args);
}
