import type { Atendimento } from "./dados";

export type Contato = { chave: string; rotulo: string; dias: number };

export const CONTATOS_NAO_FECHOU: Contato[] = [
  { chave: "d1", rotulo: "1º contato (1 dia)", dias: 1 },
  { chave: "d2", rotulo: "2º contato (2 dias)", dias: 2 },
  { chave: "d3", rotulo: "3º contato (3 dias)", dias: 3 },
];

export function contatosDe(a: Atendimento): Record<string, string> {
  return ((a as unknown as { contatos_whatsapp?: Record<string, string> }).contatos_whatsapp ?? {}) as Record<string, string>;
}

function inicioDoDia(d: Date) {
  const x = new Date(d);
  x.setHours(0, 0, 0, 0);
  return x;
}

export function dataContato(a: Atendimento, dias: number) {
  const base = inicioDoDia(new Date(a.finalizado_em ?? a.created_at));
  base.setDate(base.getDate() + dias);
  return base;
}

/** Próximo contato pendente de um cliente que não fechou (ou null se todos feitos). */
export function proximoContato(a: Atendimento) {
  const feitos = contatosDe(a);
  const c = CONTATOS_NAO_FECHOU.find((c) => !feitos[c.chave]);
  if (!c) return null;
  const data = dataContato(a, c.dias);
  return { ...c, data, vencido: data <= new Date() };
}

export function dataRenovacao(a: Atendimento) {
  const d = new Date(a.finalizado_em ?? a.created_at);
  d.setFullYear(d.getFullYear() + 1);
  return d;
}

export function linkWhatsapp(telefone: string | null, texto: string) {
  let n = (telefone ?? "").replace(/\D/g, "");
  if (!n) return null;
  if (!n.startsWith("55")) n = `55${n}`;
  return `https://wa.me/${n}?text=${encodeURIComponent(texto)}`;
}

export function lembretesPendentes(lista: Atendimento[] | undefined) {
  return (lista ?? []).filter((a) => a.status === "NÃO FECHOU" && proximoContato(a)?.vencido);
}
