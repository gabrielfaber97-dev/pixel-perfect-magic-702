import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";
import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";

export type ComparacaoIA = {
  aparelhos: { nome: string; ano: string; resumo: string }[];
  pontos: { tema: string; valores: string[]; vencedor: number | null; destaque: boolean; porque_importa: string }[];
  ganhos: string[];
  abordagem: { abertura: string; argumentos: string[]; demonstrar: string[]; objecoes: { objecao: string; resposta: string }[]; fechamento: string };
  aviso: string;
};

const str = { type: "string" } as const;
const SCHEMA = {
  type: "object",
  additionalProperties: false,
  required: ["aparelhos", "pontos", "ganhos", "abordagem", "aviso"],
  properties: {
    aparelhos: {
      type: "array",
      items: { type: "object", additionalProperties: false, required: ["nome", "ano", "resumo"], properties: { nome: str, ano: str, resumo: str } },
    },
    pontos: {
      type: "array",
      items: {
        type: "object",
        additionalProperties: false,
        required: ["tema", "valores", "vencedor", "destaque", "porque_importa"],
        properties: {
          tema: str,
          valores: { type: "array", items: str },
          vencedor: { type: ["integer", "null"] },
          destaque: { type: "boolean" },
          porque_importa: str,
        },
      },
    },
    ganhos: { type: "array", items: str },
    abordagem: {
      type: "object",
      additionalProperties: false,
      required: ["abertura", "argumentos", "demonstrar", "objecoes", "fechamento"],
      properties: {
        abertura: str,
        argumentos: { type: "array", items: str },
        demonstrar: { type: "array", items: str },
        objecoes: {
          type: "array",
          items: { type: "object", additionalProperties: false, required: ["objecao", "resposta"], properties: { objecao: str, resposta: str } },
        },
        fechamento: str,
      },
    },
    aviso: str,
  },
};

export const compararComIA = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((i: unknown) =>
    z.object({ aparelhos: z.array(z.string().min(2).max(120)).min(2).max(4), perfil: z.string().max(300).optional() }).parse(i),
  )
  .handler(async ({ data, context }): Promise<{ resultado: ComparacaoIA | null; erro: string | null }> => {
    const norm = (s: string) => s.toLowerCase().normalize("NFD").replace(/[\u0300-\u036f]/g, "").replace(/\s+/g, " ").trim();
    const chave = `${data.aparelhos.map(norm).join(" | ")}#${norm(data.perfil ?? "")}`;
    const sb = context.supabase;

    const { data: cache } = await sb.from("comparison_cache").select("resultado").eq("chave", chave).maybeSingle();
    if (cache?.resultado) return { resultado: cache.resultado as unknown as ComparacaoIA, erro: null };

    const salvar = async (r: ComparacaoIA) => {
      await sb.from("comparison_cache").upsert({ chave, resultado: r as never });
      return { resultado: r, erro: null };
    };

    const prompt = montarPrompt(data.aparelhos, data.perfil);
    const key = process.env["LOVABLE_API_KEY"];
    let erroPrincipal = "A IA não conseguiu fazer a comparação agora.";
    if (key) {
      const r = await viaLovable(prompt, key);
      if (r.resultado) return salvar(r.resultado);
      erroPrincipal = r.erro;
    }
    const gkey = process.env["GEMINI_API_KEY"];
    if (gkey) {
      const g = await viaGemini(prompt, gkey);
      if (g.resultado) return salvar(g.resultado);
      return { resultado: null, erro: g.erro };
    }
    return { resultado: null, erro: erroPrincipal };
  });

function montarPrompt(aparelhos: string[], perfil?: string) {
  return `Você é um especialista em smartphones ajudando um consultor de vendas de loja TIM no Brasil.
Compare os aparelhos abaixo. O PRIMEIRO é o aparelho atual do cliente; os demais são opções da loja.
Aparelhos: ${aparelhos.map((a, i) => `${i + 1}. ${a}`).join(" | ")}
${perfil ? `O cliente valoriza: ${perfil}` : ""}
Regras:
- Primeiro identifique o modelo exato de cada aparelho, mesmo que o nome venha abreviado, com erro de digitação ou sem marca (ex.: "a15" = Samsung Galaxy A15, "ip 13" = Apple iPhone 13, "moto g84" = Motorola Moto G84 5G, "redmi note 13" = Xiaomi Redmi Note 13). Em "nome" escreva o nome oficial completo.
- Use as especificações oficiais de lançamento do fabricante (ficha técnica do modelo vendido no Brasil). Preencha todos os campos com valores concretos (ex.: "6,1\\" OLED 60Hz", "5000 mAh", "50 MP f/1.8"). Pense com cuidado e confira cada número.
- Só escreva "não confirmado" quando o dado realmente não existir ou o modelo for desconhecido; nunca invente.
- NÃO fale de preços.
- "pontos": 8 a 12 temas (tela, processador/desempenho, câmera principal, zoom, selfie, bateria, carregamento, armazenamento/RAM, 5G, resistência à água, atualizações de sistema, etc.). "valores" na mesma ordem dos aparelhos, curtos. "vencedor" = índice (0 a n-1) do melhor ou null se empate. "destaque" = true nos 3 a 4 pontos que mais convencem o cliente.
- "ganhos": frases curtas do que o cliente ganha trocando o 1º pelo 2º.
- "abordagem": linguagem simples, falada, para o consultor usar com o cliente; "demonstrar" = coisas para mostrar com o aparelho na mão; 3 objeções comuns com respostas.
- "aviso": uma frase lembrando de conferir especificações na caixa/ficha oficial.
Formato JSON exato: {"aparelhos":[{"nome","ano","resumo"}],"pontos":[{"tema","valores":[],"vencedor":0|null,"destaque":bool,"porque_importa"}],"ganhos":[],"abordagem":{"abertura","argumentos":[],"demonstrar":[],"objecoes":[{"objecao","resposta"}],"fechamento"},"aviso"}
Tudo em português do Brasil. Responda em json.`;
}

type Res = { resultado: ComparacaoIA | null; erro: string };

async function viaLovable(prompt: string, key: string): Promise<Res> {
  const resp = await fetch("https://ai.gateway.lovable.dev/v1/responses", {
    method: "POST",
    headers: { "Content-Type": "application/json", "Lovable-API-Key": key, "X-Lovable-AIG-SDK": "fetch" },
    body: JSON.stringify({
      model: "openai/gpt-6-astra",
      input: prompt,
      stream: true,
      store: false,
      reasoning: { effort: "high" },
      text: { format: { type: "json_schema", name: "comparacao", strict: true, schema: SCHEMA } },
    }),
  });
  if (resp.status === 429) return { resultado: null, erro: "Muitas consultas à IA agora. Tente de novo em alguns segundos." };
  if (resp.status === 402 || resp.status === 403) return { resultado: null, erro: "Créditos de IA esgotados." };
  if (!resp.ok || !resp.body) {
    console.error("IA comparar falhou", resp.status, await resp.text());
    return { resultado: null, erro: "A IA não conseguiu fazer a comparação agora." };
  }
  const reader = resp.body.getReader();
  const dec = new TextDecoder();
  let buf = "";
  let texto = "";
  for (;;) {
    const { done, value } = await reader.read();
    if (done) break;
    buf += dec.decode(value, { stream: true });
    const linhas = buf.split("\n");
    buf = linhas.pop() ?? "";
    for (const l of linhas) {
      if (!l.startsWith("data:")) continue;
      const d = l.slice(5).trim();
      if (!d || d === "[DONE]") continue;
      try {
        const ev = JSON.parse(d);
        if (ev.type === "response.output_text.delta") texto += ev.delta ?? "";
      } catch {
        /* ignora */
      }
    }
  }
  try {
    return { resultado: JSON.parse(texto) as ComparacaoIA, erro: "" };
  } catch {
    console.error("IA comparar resposta inválida", texto.slice(0, 500));
    return { resultado: null, erro: "A IA respondeu em formato inesperado. Tente de novo." };
  }
}

async function viaGemini(prompt: string, key: string): Promise<Res> {
  const resp = await fetch(
    "https://generativelanguage.googleapis.com/v1beta/models/gemini-2.5-flash:generateContent",
    {
      method: "POST",
      headers: { "Content-Type": "application/json", "x-goog-api-key": key },
      body: JSON.stringify({
        contents: [{ role: "user", parts: [{ text: prompt }] }],
        generationConfig: { responseMimeType: "application/json" },
      }),
    },
  );
  if (resp.status === 429) return { resultado: null, erro: "O limite diário gratuito do Gemini acabou. Tente de novo amanhã." };
  if (!resp.ok) {
    console.error("Gemini comparar falhou", resp.status, await resp.text());
    return { resultado: null, erro: "A IA reserva (Gemini) não respondeu agora." };
  }
  const j = (await resp.json()) as { candidates?: { content?: { parts?: { text?: string }[] } }[] };
  const texto = j.candidates?.[0]?.content?.parts?.map((p) => p.text ?? "").join("") ?? "";
  try {
    return { resultado: JSON.parse(texto) as ComparacaoIA, erro: "" };
  } catch {
    console.error("Gemini resposta inválida", texto.slice(0, 500));
    return { resultado: null, erro: "A IA respondeu em formato inesperado. Tente de novo." };
  }
}
