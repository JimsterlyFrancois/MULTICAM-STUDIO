import { env } from "cloudflare:workers";
export const getDb=()=>{if(!env.DB)throw new Error("D1 DB non configurée.");return env.DB;};
export function ownerKey(request,user){return user?.id?"user:"+user.id:"device:"+String(request?.headers?.get("x-device-id")||"anonymous").slice(0,120);}
