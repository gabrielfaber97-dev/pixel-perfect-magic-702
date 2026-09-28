import { brl } from "@/lib/money";

type Item = { nome: string; preco: number };

export type DadosProposta = {
  cliente: string;
  consultor?: string | null;
  telefoneConsultor?: string | null;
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
  doc.text("Ficha de atendimento — proposta", M, 22);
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

  const totalPacotes = d.pacotes.reduce((total, item) => total + Number(item.preco), 0);
  const valorAparelhoCliente = d.precoAparelho + d.protecao + (d.seguro ?? 0);
  const totalAcessorios = d.acessorios.reduce((total, item) => total + Number(item.preco), 0);

  secao("Resumo da oferta");
  linha("Cliente", d.cliente || "—");
  linha("Plano", d.plano ? `${d.plano} — ${brl(d.valorPlano)}/mês` : "—");
  linha("Pacotes adicionais", brl(totalPacotes));
  linha("Aparelho", d.aparelho ? `${d.aparelho} — ${brl(valorAparelhoCliente)}` : "—");
  linha(
    "Forma de pagamento",
    d.parcelas && valorAparelhoCliente
      ? `${d.parcelas}x de ${brl(valorAparelhoCliente / d.parcelas)}`
      : "—",
  );
  linha("Acessórios", brl(totalAcessorios));
  if (d.consultor || d.telefoneConsultor) {
    linha("Seu consultor", [d.consultor, d.telefoneConsultor].filter(Boolean).join(" · "));
  }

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
  caixa("TOTAL PRODUTOS E SERVIÇOS", brl(d.totalProdutos));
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
