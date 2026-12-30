import { createMiddleware } from "@tanstack/react-start";
import { getCurrentUser } from "@/lib/auth.server";
const device=()=>{try{return window.localStorage.getItem("multicam.device-id")||"";}catch{return "";}};
export const authMiddleware=createMiddleware({type:"function"}).client(async({next})=>next({headers:{"x-device-id":device()}})).server(async({next,request})=>next({context:{user:await getCurrentUser(request)}}));
export const cloudflareRequestMiddleware=createMiddleware({type:"request"}).server(async({next,request})=>next({context:{user:await getCurrentUser(request)}}));
export const requireUser=createMiddleware({type:"function"}).server(async({next,context})=>{if(!context.user)throw Object.assign(new Error("Connexion requise."),{status:401});return next({context:{user:context.user}});});
export const requireUserRoute=createMiddleware({type:"request"}).server(async({next,context})=>context.user?next({context:{user:context.user}}):Response.json({error:"Connexion requise."},{status:401}));
export const verifyCaller=(verify)=>createMiddleware({type:"request"}).server(async({next,request,context})=>{const caller=await verify({request:request.clone(),context});return caller?next({context:{caller}}):Response.json({error:"Unauthorized"},{status:401});});
