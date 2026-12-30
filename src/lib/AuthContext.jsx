import { queryOptions, useQuery, useQueryClient } from "@tanstack/react-query";
import { createContext, useContext, useMemo } from "react";
import { cloudflare } from "@/api/cloudflareClient";
import { currentUrl } from "@/lib/authReturnTo";
export const authQuery=queryOptions({queryKey:["auth","me"],queryFn:async()=>{try{return {user:await cloudflare.auth.me(),error:null};}catch(e){if(e?.status===401||e?.status===403)return {user:null,error:null};throw e;}},staleTime:60000,retry:false,enabled:typeof window!=="undefined"});
const AuthContext=createContext(null);
export function AuthProvider({children}){const qc=useQueryClient();const {data,error,isPending}=useQuery(authQuery);const value=useMemo(()=>({user:data?.user??null,isAuthenticated:!!data?.user,isLoadingAuth:isPending,authError:error?{type:"unknown",message:error.message}:null,refresh:()=>qc.fetchQuery({...authQuery,staleTime:0}),logout:async()=>{await cloudflare.auth.logout();qc.setQueryData(authQuery.queryKey,{user:null,error:null});},navigateToLogin:()=>{window.location.href="/login?returnTo="+encodeURIComponent(currentUrl());}}),[data,error,isPending,qc]);return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;}
export function useAuth(){const ctx=useContext(AuthContext);if(!ctx)throw new Error("useAuth must be used within AuthProvider");return ctx;}
