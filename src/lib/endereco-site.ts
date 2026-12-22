import "server-only";
import { headers } from "next/headers";

/** Endereço público do site: APP_URL em produção; sem ela, o endereço que está sendo usado agora. */
export async function enderecoDoSite() {
  if (process.env.APP_URL) return process.env.APP_URL.replace(/\/$/, "");
  const h = await headers();
  return `${h.get("x-forwarded-proto") ?? "http"}://${h.get("host")}`;
}
