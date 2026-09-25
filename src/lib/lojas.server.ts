import { createHmac, timingSafeEqual } from "crypto";

const VALIDADE_MS = 1000 * 60 * 60 * 24 * 90; // 90 dias

function assinar(payload: string) {
  return createHmac("sha256", process.env["STORE_SESSION_SECRET"]!).update(payload).digest("hex");
}

export function gerarTokenLoja(storeId: string) {
  const payload = `${storeId}.${Date.now() + VALIDADE_MS}`;
  return `${payload}.${assinar(payload)}`;
}

/** Retorna o id da loja se o token for válido; senão null. */
export function lerTokenLoja(token: string | null | undefined): string | null {
  if (!token) return null;
  const partes = token.split(".");
  if (partes.length !== 3) return null;
  const [id, exp, sig] = partes as [string, string, string];
  const esperado = Buffer.from(assinar(`${id}.${exp}`));
  const recebido = Buffer.from(sig);
  if (esperado.length !== recebido.length || !timingSafeEqual(esperado, recebido)) return null;
  if (Number(exp) < Date.now()) return null;
  return id;
}

export function emailSintetico() {
  return `c-${crypto.randomUUID()}@consultor.rochasales.app`;
}
