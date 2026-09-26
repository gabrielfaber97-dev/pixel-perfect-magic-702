import { brl } from "@/lib/money";

type Item = { nome: string; preco: number };

export type DadosProposta = {
  cliente: string;
  consultor?: string | null;
  plano: string | null;
  valorPlano: number;
  pacotes: Item[];
  aparelho: string | null;
  precoAparelho: number;
  parcelas: number | null;
  protecao: number;
  seguro: number | null;
  acessorios: Item[];
  totalProdutos: number;
  totalMensal: number;
  /** true = versão para o cliente: não mostra o seguro; o valor dele entra na parcela sem ser mencionado */
  paraCliente?: boolean;
};

export async function gerarPropostaPdf(d: DadosProposta) {
  const { jsPDF } = await import("jspdf");
  const doc = new jsPDF({ unit: "mm", format: "a4" });
  const W = 210;
  const M = 16;
  const azul: [number, number, number] = [0, 45, 114];

  doc.setFillColor(...azul);
  doc.rect(0, 0, W, 30, "F");
  doc.setTextColor(255, 255, 255);
  doc.setFont("helvetica", "bold");
  doc.setFontSize(18);
  doc.text("ROCHA TELECOM | TIM", M, 14);
  doc.setFontSize(11);
  doc.setFont("helvetica", "normal");
  doc.text("Proposta comercial", M, 22);
  doc.text(new Date().toLocaleDateString("pt-BR"), W - M, 22, { align: "right" });

  let y = 42;
  doc.setTextColor(30, 30, 30);
  const secao = (t: string) => {
    y += 3;
    doc.setFont("helvetica", "bold");
    doc.setFontSize(12);
    doc.setTextColor(...azul);
    doc.text(t, M, y);
    doc.setDrawColor(...azul);
    doc.line(M, y + 1.5, W - M, y + 1.5);
    y += 8;
    doc.setTextColor(30, 30, 30);
  };
  const linha = (r: string, v: string) => {
    if (y > 270) { doc.addPage(); y = 20; }
    doc.setFont("helvetica", "normal");
    doc.setFontSize(10.5);
    const txt = doc.splitTextToSize(r, 110) as string[];
    doc.text(txt, M, y);
    doc.setFont("helvetica", "bold");
    doc.text(v, W - M, y, { align: "right" });
    y += 6 * txt.length;
  };

  secao("Cliente");
  linha("Nome", d.cliente || "—");
  if (d.consultor) linha("Consultor", d.consultor);

  secao("Plano mensal");
  linha(d.plano ?? "Plano não selecionado", d.plano ? `${brl(d.valorPlano)}/mês` : "—");
  d.pacotes.forEach((p) => linha(`+ ${p.nome}`, `${brl(Number(p.preco))}/mês`));

  secao("Aparelho e produtos");
  linha(d.aparelho ?? "Aparelho não selecionado", d.aparelho ? brl(d.precoAparelho) : "—");
  if (d.parcelas && d.precoAparelho) {
    const baseParcela = d.precoAparelho + d.protecao + (d.paraCliente ? (d.seguro ?? 0) : 0);
    linha("Forma de pagamento", `${d.parcelas}x de ${brl(baseParcela / d.parcelas)}`);
  }
  if (d.protecao) linha("Proteção de tela", brl(d.protecao));
  if (d.seguro && !d.paraCliente) linha("Seguro", brl(d.seguro));
  d.acessorios.forEach((a) => linha(a.nome, brl(Number(a.preco))));

  y += 4;
  const caixa = (r: string, v: string) => {
    doc.setFillColor(...azul);
    doc.roundedRect(M, y - 6, W - 2 * M, 11, 2, 2, "F");
    doc.setTextColor(255, 255, 255);
    doc.setFont("helvetica", "bold");
    doc.setFontSize(12);
    doc.text(r, M + 4, y + 1.5);
    doc.text(v, W - M - 4, y + 1.5, { align: "right" });
    y += 14;
  };
  caixa("TOTAL PRODUTOS", brl(d.totalProdutos));
  caixa("TOTAL MENSAL TIM", `${brl(d.totalMensal)}/mês`);

  doc.setTextColor(110, 110, 110);
  doc.setFont("helvetica", "normal");
  doc.setFontSize(8.5);
  doc.text(
    doc.splitTextToSize(
      "Proposta válida somente na data de emissão. Preços e condições sujeitos à tabela comercial vigente e análise de crédito.",
      W - 2 * M,
    ),
    M,
    285,
  );

  const nome = (d.cliente || "cliente").replace(/[^\w]+/g, "-").toLowerCase();
  doc.save(`proposta-${nome}.pdf`);
}
