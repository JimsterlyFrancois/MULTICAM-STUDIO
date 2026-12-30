import { cloudflare } from "@/api/cloudflareClient";
export const loginWithMfa=(email,password)=>cloudflare.auth.loginViaEmailPassword({email,password});
export const continueMfa=async()=>{throw new Error("MFA non configurée.");};
export const loginWithSocial=async()=>{throw new Error("La connexion sociale n'est pas configurée.");};
export const loginWithGoogle=loginWithSocial;
