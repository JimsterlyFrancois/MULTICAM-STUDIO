export class MfaError extends Error{constructor(message,status){super(message);this.status=status;}get mustSignInAgain(){return this.status===401;}}
export const mfaSession=()=>({verify:async()=>{},sendSignInCode:async()=>{},setupAuthenticator:async()=>{},confirmAuthenticator:async()=>{},sendPhoneCode:async()=>{},confirmPhone:async()=>{},status:async()=>({methods:[]}),sendProofCode:async()=>{},removeMethod:async()=>{},forgetDevices:async()=>{}});
export const signInToManageMfa=async()=>{throw new Error("MFA non configurée.");};
export const resumeMfa=async()=>null;
export const loadSignInOptions=async()=>({name:"MULTICAM STUDIO",auth_config:{enable_google_login:false,enable_email_code_login:false,enable_username_password:true,mfa_policy:"disabled"}});
export const signInWithProvider=async()=>{throw new Error("La connexion sociale n'est pas configurée.");};
export const finishSignIn=(_token,returnTo)=>{window.location.href=returnTo;};
