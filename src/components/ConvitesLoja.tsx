import { useQuery, useQueryClient } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";
import { toast } from "sonner";
import { supabase } from "@/integrations/supabase/client";
import { criarConvite } from "@/lib/lojas.functions";
import { Button } from "@/components/ui/button";

export function ConvitesLoja() {
  const qc = useQueryClient();
  const gerar = useServerFn(criarConvite);
  const { data } = useQuery({
    queryKey: ["convites-loja"],
    queryFn: async () => {
      const { data } = await supabase
        .from("store_invites")
        .select("id, codigo, usado_em, stores(nome)")
        .order("created_at", { ascending: false })
        .limit(20);
      return data ?? [];
    },
  });

  async function novo() {
    try {
      const r = await gerar();
      toast.success(`Convite gerado: ${r.codigo}`);
      qc.invalidateQueries({ queryKey: ["convites-loja"] });
    } catch {
      toast.error("Não foi possível gerar o convite.");
    }
  }

  return (
    <div className="card-grande space-y-3 p-4">
      <div className="flex items-center justify-between gap-2">
        <div>
          <p className="font-semibold">Convites para novas lojas</p>
          <p className="text-xs text-muted-foreground">
            Envie o código para a loja. Ela usa em "Criar login da loja" na tela inicial (cada código vale uma vez).
          </p>
        </div>
        <Button onClick={novo}>Gerar convite</Button>
      </div>
      {data?.map((c) => (
        <div key={c.id} className="flex items-center justify-between rounded-lg border px-3 py-2 text-sm">
          <span className="font-mono font-bold">{c.codigo}</span>
          <span className="text-xs text-muted-foreground">
            {c.usado_em ? `Usado por ${(c.stores as { nome: string } | null)?.nome ?? "loja"}` : "Disponível"}
          </span>
        </div>
      ))}
    </div>
  );
}
