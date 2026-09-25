import { useState } from "react";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import {
  Command,
  CommandInput,
  CommandList,
  CommandEmpty,
  CommandGroup,
  CommandItem,
} from "@/components/ui/command";
import { ChevronDown, Search, X } from "lucide-react";
import { cn } from "@/lib/utils";

type Opcao = { value: string; label: string; hint?: string | undefined };

/**
 * Select com busca por nome. Mostra um botão que abre uma lista filtrável.
 * Pensado para listas grandes (centenas de aparelhos/planos) onde um <select>
 * comum não dá para procurar.
 */
export function BuscaSelect({
  opcoes,
  value,
  onChange,
  placeholder = "Selecione…",
  placeholderBusca = "Buscar por nome…",
  vazio = "Nenhum resultado.",
  className,
}: {
  opcoes: Opcao[];
  value: string;
  onChange: (value: string) => void;
  placeholder?: string;
  placeholderBusca?: string;
  vazio?: string;
  className?: string;
}) {
  const [aberto, setAberto] = useState(false);
  const selecionado = opcoes.find((o) => o.value === value) ?? null;

  return (
    <Popover open={aberto} onOpenChange={setAberto}>
      <PopoverTrigger asChild>
        <button
          type="button"
          role="combobox"
          aria-expanded={aberto}
          className={cn(
            "flex h-11 w-full items-center justify-between gap-2 rounded-lg border bg-background px-3 text-left text-sm transition-colors hover:bg-secondary/50 focus:outline-none focus:ring-2 focus:ring-ring",
            className,
          )}
        >
          <span className={cn("truncate", !selecionado && "text-muted-foreground")}>
            {selecionado ? selecionado.label : placeholder}
          </span>
          {selecionado ? (
            <X
              className="h-4 w-4 shrink-0 opacity-60 hover:opacity-100"
              onClick={(e) => {
                e.stopPropagation();
                onChange("");
              }}
            />
          ) : (
            <ChevronDown className="h-4 w-4 shrink-0 opacity-60" />
          )}
        </button>
      </PopoverTrigger>
      <PopoverContent
        align="start"
        className="w-[var(--radix-popover-trigger-width)] min-w-[16rem] p-0"
        onOpenAutoFocus={(e) => e.preventDefault()}
      >
        <Command shouldFilter={true} filter={(itemValue, search) => {
          // cmdk filtra por itemValue; passamos o label como value via data-value
          const v = itemValue.toLowerCase();
          const s = search.toLowerCase();
          return v.includes(s) ? 1 : 0;
        }}>
          <div className="flex items-center border-b px-3">
            <Search className="mr-2 h-4 w-4 shrink-0 opacity-50" />
            <CommandInput placeholder={placeholderBusca} className="h-10 flex-1 bg-transparent text-sm outline-none" />
          </div>
          <CommandList className="max-h-[280px]">
            <CommandEmpty>{vazio}</CommandEmpty>
            <CommandGroup>
              {opcoes.map((o) => (
                <CommandItem
                  key={o.value}
                  value={o.label}
                  onSelect={() => {
                    onChange(o.value);
                    setAberto(false);
                  }}
                  className="gap-2"
                >
                  <span className="truncate">{o.label}</span>
                  {o.hint ? (
                    <span className="ml-auto shrink-0 text-xs text-muted-foreground">{o.hint}</span>
                  ) : null}
                </CommandItem>
              ))}
            </CommandGroup>
          </CommandList>
        </Command>
      </PopoverContent>
    </Popover>
  );
}
