# Central de Atualizações: tabela de preços e mapa de planos

## O que você vai ter
Uma nova aba **Atualizações** dentro da Administração, com duas áreas:

**1. Tabela de preços (planilha Excel, ex.: "tabela-dia-23.xlsx")**
- Você envia a planilha nova toda vez que ela mudar (diária ou semanal).
- O sistema lê as abas automaticamente:
  - **REV**: todos os aparelhos (código, descrição, categoria 21X, preço pré, preço base, preço em cada plano — Controle, Black, Black Família, Fibra, Fixo, Live — data fim da oferta, tecnologia 4G/5G, valores do seguro completo / roubo e furto / quebra).
  - **ACESSÓRIOS REV**: acessórios com preço por plano.
  - **TRADE IN**: preços com troca de aparelho (boost trade in).
  - **COMPRE E LEVE** e **REGRAS**: guardadas como referência para consulta.
- Antes de gravar, aparece um resumo: "X aparelhos novos, Y preços alterados, Z retirados", com data de início da tabela.
- Ao confirmar, essa vira a **tabela ativa**; as anteriores ficam no histórico e podem ser reativadas com um clique (voltar versão).
- Aparelhos que saírem da tabela ficam inativos (não somem dos atendimentos antigos).

**2. Mapa de planos (PDF "Tá na Rede TIM")**
- Você envia o PDF; a inteligência artificial lê as páginas e extrai **apenas os planos válidos para São Paulo** (ignora as condições "exceto SP" e usa as "exclusivo SP"): nome, preço fidelizado / não fidelizado, preço por pessoa (família), GB, bônus, benefícios e **focos de oferta**.
- Mostra uma lista para você conferir e corrigir antes de salvar — nada entra sem sua confirmação.
- Ao salvar, os planos de SP são atualizados (região SP / SP INTERIOR) e a versão anterior fica no histórico.

## Como isso aparece para o consultor
- Na tela de aparelhos, simulação e no atendimento, ao escolher o plano do cliente, o preço do aparelho vem direto da coluna daquele plano na tabela ativa.
- Se o aparelho não tiver preço para aquele plano: "INFORMAÇÃO NÃO ENCONTRADA NA TABELA COMERCIAL ATIVA".
- A data da tabela ativa aparece no topo ("Base de preços: 23/09/2026").
- Foco de oferta aparece destacado nos planos.

## Detalhes técnicos
- Novas tabelas: `price_table_versions` (id, arquivo, data_inicio, ativa, resumo, criado_por), `device_prices` (versao_id, device_id/código SAP, coluna_plano, preco, trade_in), `offer_map_versions` (id, arquivo, ativa, planos jsonb), `price_table_sheets` (abas de referência em jsonb). `devices` ganha `codigo`, `categoria_mkt`, `tecnologia`, `data_fim_oferta`, `preco_pre`, `preco_base`, `seguro_*`; `plans` ganha `foco_oferta`, `preco_nao_fidelizado`, `preco_por_pessoa`, `offer_map_version_id`. GRANTs + RLS: leitura autenticados, escrita admin.
- Planilha lida no navegador com a biblioteca `xlsx` (cabeçalho localizado pela linha que contém "CÓDIGO"); gravação em lotes por uma função do servidor que valida que o usuário é administrador.
- PDF: dividido em blocos de páginas no navegador (`pdf-lib`), cada bloco enviado a uma função do servidor que chama o Gemini (Lovable AI) com instrução de extrair só SP e devolver JSON estruturado; resultados juntados e mostrados para revisão.
- O cálculo de parcelamento (10x / 12x / 21x) passa a usar o preço da coluna do plano escolhido.
