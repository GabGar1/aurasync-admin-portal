import { useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import { Check, ChevronsUpDown, Loader2 } from 'lucide-react';
import { productsApi } from '@/services/api';
import { useDebounce } from '@/hooks/useDebounce';
import { cn } from '@/lib/utils';
import { formatCurrency } from '@/lib/formatters';
import { ProductThumb } from '@/components/ProductThumb';
import { Button } from '@/components/ui/button';
import { Popover, PopoverContent, PopoverTrigger } from '@/components/ui/popover';
import { Command, CommandEmpty, CommandGroup, CommandInput, CommandItem, CommandList } from '@/components/ui/command';

export interface PickedVariant {
  variant_id: string;
  product_name: string;
  variant_name: string;
  sku: string;
  price: number;
  stock_quantity: number;
  image_url?: string | null;
}

interface Props {
  value: PickedVariant | null;
  onSelect: (variant: PickedVariant) => void;
  placeholder?: string;
}

/** Variation label: its option values (e.g. "Prata"), or nothing for a single-variation product. */
function variantDetail(option: Pick<PickedVariant, 'variant_name' | 'sku'>): string {
  return [option.variant_name, option.sku].filter(Boolean).join(' · ');
}

function StockHint({ quantity }: { quantity: number }) {
  if (quantity <= 0) return <span className="text-destructive">Sem estoque</span>;
  return <span>{quantity} em estoque</span>;
}

export default function VariantPicker({ value, onSelect, placeholder = 'Buscar produto ou variação...' }: Props) {
  const [open, setOpen] = useState(false);
  const [search, setSearch] = useState('');
  const debouncedSearch = useDebounce(search, 300);

  const { data, isFetching } = useQuery({
    queryKey: ['variant-picker', debouncedSearch],
    queryFn: () => productsApi.getAll({ search: debouncedSearch || undefined, limit: 10 }),
    enabled: open,
    placeholderData: (previousData) => previousData,
  });

  // The API sends decimals as strings: normalise once so prices format and add up correctly.
  const options: PickedVariant[] = (data?.products ?? []).flatMap((product) =>
    product.variants.map((variant, index) => ({
      variant_id: variant.id,
      product_name: product.name,
      // Unnamed variations of the same product still need to be told apart.
      variant_name: variant.name || (product.variants.length > 1 ? `Variação ${index + 1}` : ''),
      sku: variant.sku ?? '',
      price: Number(variant.price),
      stock_quantity: Number(variant.stock_quantity),
      image_url: product.image_url ?? null,
    }))
  );

  // Keyboard highlight: results arrive asynchronously, so fall back to the first one
  // whenever the highlighted item is no longer in the list (Enter always picks something).
  const [highlighted, setHighlighted] = useState('');
  const activeValue = options.some((o) => o.variant_id === highlighted) ? highlighted : options[0]?.variant_id ?? '';

  const selectedDetail = value ? variantDetail(value) : '';

  return (
    <Popover open={open} onOpenChange={setOpen}>
      <PopoverTrigger asChild>
        <Button
          variant="outline"
          role="combobox"
          aria-expanded={open}
          aria-label={value ? `Produto: ${[value.product_name, selectedDetail].filter(Boolean).join(' – ')}` : placeholder}
          className="h-auto min-h-10 w-full justify-between gap-2 px-3 py-1.5 font-normal"
        >
          {value ? (
            <span className="flex min-w-0 flex-1 items-center gap-2.5 text-left">
              <ProductThumb src={value.image_url} alt="" className="h-7 w-7 rounded" />
              <span className="min-w-0 flex-1">
                <span className="block truncate text-sm">{value.product_name}</span>
                {selectedDetail ? <span className="block truncate text-xs text-muted-foreground">{selectedDetail}</span> : null}
              </span>
              <span className="shrink-0 text-sm font-medium tabular-nums">{formatCurrency(value.price)}</span>
            </span>
          ) : (
            <span className="truncate text-muted-foreground">{placeholder}</span>
          )}
          <ChevronsUpDown className="h-4 w-4 shrink-0 opacity-50" />
        </Button>
      </PopoverTrigger>
      <PopoverContent
        className="w-[var(--radix-popover-trigger-width)] min-w-[min(26rem,calc(100vw-2rem))] p-0"
        align="start"
      >
        <Command shouldFilter={false} loop value={activeValue} onValueChange={setHighlighted}>
          <CommandInput
            placeholder="Nome, variação ou SKU..."
            value={search}
            onValueChange={setSearch}
          />
          <CommandList className="max-h-[min(22rem,50dvh)]">
            {isFetching && options.length === 0 ? (
              <div className="flex items-center justify-center gap-2 py-6 text-sm text-muted-foreground">
                <Loader2 className="h-4 w-4 animate-spin" />
                Buscando produtos…
              </div>
            ) : (
              <CommandEmpty>
                {debouncedSearch ? `Nenhum produto encontrado para “${debouncedSearch}”` : 'Nenhum produto cadastrado'}
              </CommandEmpty>
            )}
            <CommandGroup className={cn('transition-opacity duration-150', isFetching && options.length > 0 && 'opacity-60')}>
              {options.map((option) => {
                const selected = value?.variant_id === option.variant_id;
                const detail = variantDetail(option);
                return (
                  <CommandItem
                    key={option.variant_id}
                    value={option.variant_id}
                    onSelect={() => {
                      onSelect(option);
                      setOpen(false);
                    }}
                    className="gap-3 rounded-md px-2 py-2"
                  >
                    <ProductThumb src={option.image_url} alt="" className="h-9 w-9" />
                    <div className="min-w-0 flex-1">
                      <p className="truncate text-sm font-medium">{option.product_name}</p>
                      <p className="truncate text-xs text-muted-foreground">{detail || 'Variação única'}</p>
                    </div>
                    <div className="shrink-0 text-right">
                      <p className="text-sm font-medium tabular-nums">{formatCurrency(option.price)}</p>
                      <p className="text-xs tabular-nums text-muted-foreground">
                        <StockHint quantity={option.stock_quantity} />
                      </p>
                    </div>
                    <Check className={cn('h-4 w-4 shrink-0 text-primary', selected ? 'opacity-100' : 'opacity-0')} />
                  </CommandItem>
                );
              })}
            </CommandGroup>
          </CommandList>
        </Command>
      </PopoverContent>
    </Popover>
  );
}
