import { S3Client,PutObjectCommand,HeadObjectCommand,GetObjectCommand,DeleteObjectCommand } from "@aws-sdk/client-s3";
import { getSignedUrl } from "@aws-sdk/s3-request-presigner";
const bucket=process.env.S3_BUCKET;
const client=new S3Client({region:process.env.S3_REGION??"auto",endpoint:process.env.S3_ENDPOINT,forcePathStyle:true,credentials:process.env.S3_ACCESS_KEY_ID&&process.env.S3_SECRET_ACCESS_KEY?{accessKeyId:process.env.S3_ACCESS_KEY_ID,secretAccessKey:process.env.S3_SECRET_ACCESS_KEY}:undefined});
export function storageReady(){return Boolean(bucket&&process.env.S3_ACCESS_KEY_ID&&process.env.S3_SECRET_ACCESS_KEY&&process.env.S3_ENDPOINT)}
export async function putObject(key:string,body:Buffer|Uint8Array,contentType:string){if(!storageReady())throw Error("Storage S3/R2 não configurado");await client.send(new PutObjectCommand({Bucket:bucket,Key:key,Body:body,ContentType:contentType}));return key}
export async function objectExists(key:string){if(!storageReady())return false;try{await client.send(new HeadObjectCommand({Bucket:bucket,Key:key}));return true}catch{return false}}
export async function getObjectBuffer(key:string){if(!storageReady())throw Error("Storage S3/R2 não configurado");const r=await client.send(new GetObjectCommand({Bucket:bucket,Key:key}));if(!r.Body)throw Error("Objeto sem conteúdo: "+key);return Buffer.from(await r.Body.transformToByteArray())}
export async function deleteObject(key:string){if(!storageReady())throw Error("Storage S3/R2 não configurado");await client.send(new DeleteObjectCommand({Bucket:bucket,Key:key}))}
export async function signedObjectUrl(key:string,download=false){if(!await objectExists(key))throw Error("Arquivo não encontrado no storage: "+key);return getSignedUrl(client,new GetObjectCommand({Bucket:bucket,Key:key,...(download?{ResponseContentDisposition:'attachment; filename="episode.mp4"'}:{})}),{expiresIn:Number(process.env.STORAGE_URL_TTL_SECONDS??900)})}
