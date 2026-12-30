import { createFileRoute } from "@tanstack/react-router";
import { env } from "cloudflare:workers";
import { getCurrentUser } from "@/lib/auth.server";
import { getDb,ownerKey } from "@/lib/cloudflare.server";
const reply=(d,s=200)=>Response.json(d,{status:s});
export const Route=createFileRoute("/api/files")({server:{handlers:{
 POST:async({request})=>{const user=await getCurrentUser(request),owner=ownerKey(request,user),form=await request.formData(),file=form.get("file");if(!(file instanceof File)||file.size>2*1024*1024*1024)return reply({error:"Fichier invalide ou trop volumineux."},400);if(!env.MEDIA_BUCKET)return reply({error:"Le bucket R2 n'est pas configuré."},503);const key="productions/"+crypto.randomUUID()+"/"+String(file.name).replace(/[^a-zA-Z0-9._-]/g,"_");await env.MEDIA_BUCKET.put(key,file.stream(),{httpMetadata:{contentType:file.type||"application/octet-stream"}});return reply({file_uri:"r2://"+key},201);},
 GET:async({request})=>{const user=await getCurrentUser(request),owner=ownerKey(request,user),key=new URL(request.url).searchParams.get("key");if(!key||!env.MEDIA_BUCKET)return reply({error:"Fichier introuvable."},404);const row=await getDb().prepare("SELECT id FROM records WHERE entity='Production' AND owner_id=? AND json_extract(data,'$.file_uri')=?").bind(owner,"r2://"+key).first();if(!row)return reply({error:"Accès refusé."},403);const object=await env.MEDIA_BUCKET.get(key);if(!object)return reply({error:"Fichier introuvable."},404);const headers=new Headers();object.writeHttpMetadata(headers);headers.set("etag",object.httpEtag);headers.set("Cache-Control","private, no-store");return new Response(object.body,{headers});}
}}});
