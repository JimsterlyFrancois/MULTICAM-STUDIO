import { createStart } from "@tanstack/react-start";
import { authMiddleware, cloudflareRequestMiddleware } from "@/lib/auth-middleware";
export const startInstance=createStart(()=>({requestMiddleware:[cloudflareRequestMiddleware],functionMiddleware:[authMiddleware]}));
