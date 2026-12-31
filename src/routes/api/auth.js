import { createFileRoute } from "@tanstack/react-router";
import { clearLoginCookie,createLoginSession,createUser,digest,getCurrentUser,verifyPassword,createPassword } from "@/lib/auth.server";
import { getDb } from "@/lib/cloudflare.server";
const reply=(data,status=200,headers={})=>Response.json(data,{status,headers});
const tokenFrom=r=>(r.headers.get("Cookie")||"").split(";").map(x=>x.trim()).find(x=>x.startsWith("mc_session="))?.slice(11)||null;
async function handle(request){const action=new URL(request.url).searchParams.get("action")||"me",headers=new Headers();try{
 if(request.method==="POST"){const origin=request.headers.get("Origin");if(!origin||new URL(origin).origin!==new URL(request.url).origin)return reply({error:"Requête inter-origines refusée."},403);const size=Number(request.headers.get("Content-Length")||0);if(size>64*1024)return reply({error:"Requête trop volumineuse."},413);}
 if(request.method==="GET"&&action==="me"){const user=await getCurrentUser(request);return reply(user||{error:"Non connecté."},user?200:401);}
 const body=await request.json().catch(()=>({})),db=getDb();
 if(action==="register"){const user=await createUser(body.email,body.password);await createLoginSession(user,headers);return reply({user},201,headers);}
 if(action==="login"){const email=String(body.email||"").trim().toLowerCase(),row=await db.prepare("SELECT id,email,password_salt,password_hash,role,full_name FROM users WHERE email=?").bind(email).first();if(!row||!await verifyPassword(String(body.password||""),row.password_salt,row.password_hash))return reply({error:"Adresse e-mail ou mot de passe incorrect."},401);const user={id:row.id,email:row.email,role:row.role,full_name:row.full_name};await createLoginSession(user,headers);return reply({user},200,headers);}
 if(action==="logout"){const token=tokenFrom(request);if(token)await db.prepare("DELETE FROM auth_sessions WHERE token_hash=?").bind(await digest(token)).run();clearLoginCookie(headers);return reply({ok:true},200,headers);}
 if(action==="reset-request")return reply({error:"L'envoi d'e-mails Cloudflare doit être configuré avant la récupération du mot de passe."},503);
 if(action==="reset"){const token=String(body.token||"");const row=await db.prepare("SELECT id,user_id FROM password_resets WHERE token_hash=? AND expires_at>?").bind(await digest(token),Date.now()).first();if(!row)return reply({error:"Lien invalide ou expiré."},400);const p=await createPassword(String(body.password||""));await db.batch([db.prepare("UPDATE users SET password_salt=?,password_hash=? WHERE id=?").bind(p.salt,p.hash,row.user_id),db.prepare("DELETE FROM password_resets WHERE user_id=?").bind(row.user_id),db.prepare("DELETE FROM auth_sessions WHERE user_id=?").bind(row.user_id)]);return reply({ok:true});}
 return reply({error:"Action inconnue."},404);
 }catch(e){return reply({error:e.message||"Erreur interne."},e.message?.includes("UNIQUE")?409:400);}}
export const Route=createFileRoute("/api/auth")({server:{handlers:{GET:({request})=>handle(request),POST:({request})=>handle(request)}}});
