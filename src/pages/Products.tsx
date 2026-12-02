import { useState, useCallback, Fragment } from "react";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { productsApi, getFriendlyError } from "@/services/api";
import { useWebSocket } from "@/hooks/useWebSocket";
import { useTableFilters } from "@/hooks/useTableFilters";
import { useAuth } from "@/hooks/useAuth";
import { can } from "@/lib/permissions";
import { formatCurrency } from "@/lib/formatters";
import { totalStock, nextStockSort, stockLevel, variantSummary, type StockSort } from "@/lib/stock";
import { activeBadge } from "@/lib/status";
import { PageHeader } from "@/components/PageHeader";
import { StatusBadge } from "@/components/StatusBadge";
import { ProductThumb } from "@/components/ProductThumb";
import { toast } from "sonner";
import type { ProductVariant } from "@/types";

import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";

import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert";
import { Skeleton } from "@/components/ui/skeleton";
import DataTablePagination from "@/components/DataTablePagination";
import { Package, Search, ChevronDown, ArrowDown, ArrowUp, ArrowUpDown, RefreshCw, AlertTriangle } from "lucide-react";

const stockStyle = {
  ok: { text: 'text-success', dot: 'bg-success', badge: null },
  low: { text: 'text-warning', dot: 'bg-warning', badge: null },
  restock: { text: 'text-destructive', dot: 'bg-destructive', badge: { tone: 'danger' as const, label: 'Repor' } },
  oversold: {
    text: 'text-destructive',
    dot: 'bg-destructive',
    badge: { tone: 'danger' as const, label: 'Vendido além do estoque' },
  },
};

function StockIndicator({ quantity }: { quantity: number }) {
  const style = stockStyle[stockLevel(quantity)];
  return (
    <span
      className={`flex flex-wrap items-center gap-1.5 font-medium tabular-nums ${style.text}`}
      title={quantity < 0 ? 'A Nuvemshop vendeu mais unidades do que o estoque registrado no AuraSync' : undefined}
    >
      <span aria-hidden className={`h-2 w-2 rounded-full ${style.dot}`} />
      {quantity}
      {style.badge ? <StatusBadge {...style.badge} /> : null}
    </span>
  );
}

function DimensionsDisplay({ variant }: { variant: ProductVariant }) {
  const v = variant as unknown as Record<string, unknown>;
  const weight = v.weight as number | null | undefined;
  const height = v.height as number | null | undefined;
  const width = v.width as number | null | undefined;
  const depth = v.depth as number | null | undefined;

  const hasDimensions = weight != null || height != null || width != null || depth != null;
  if (!hasDimensions) return <span className="text-muted-foreground">-</span>;

  return (
    <div className="text-xs text-muted-foreground space-y-0.5">
      {weight != null && <div>Peso: {Number(weight).toFixed(3)} kg</div>}
      {(height != null || width != null || depth != null) && (
        <div>
          Dim.: {[width, height, depth]
            .filter((d) => d != null)
            .map((d) => Number(d))
            .join(" × ")}{" "}
          cm
        </div>
      )}
    </div>
  );
}

const categories = ["Brincos", "Anéis", "Braceletes", "Chokers", "Conjuntos", "Pingentes", "Chaveiros", "Decoração", "Pulseiras", "Geral"];

export default function Products() {
  const qc = useQueryClient();
  const { user } = useAuth();
  const canSync = can(user?.role, "products.sync");

  const { page, limit, search, debouncedSearch, filter, setPage, changeSearch, changeLimit, changeFilter } = useTableFilters<{ category: string }>();
  const category = filter?.category ?? 'all';
  // Applied by the API to the whole list, so the order holds across pages.
  const [stockSort, setStockSort] = useState<StockSort | null>(null);

  function toggleStockSort() {
    setStockSort(nextStockSort(stockSort));
    setPage(1);
  }

  const { data, isLoading, isError, refetch } = useQuery({
    queryKey: ["products", page, limit, debouncedSearch, category, stockSort],
    queryFn: async () => {
      return productsApi.getAll({
        page,
        limit,
        search: debouncedSearch || undefined,
        category: category !== "all" ? category : undefined,
        sort: stockSort ?? undefined,
      });
    },
    placeholderData: (previousData) => previousData,
  });

  useWebSocket("products_updated", useCallback(() => {
    qc.invalidateQueries({ queryKey: ["products"] });
    toast.success("Produtos atualizados em tempo real!");
  }, [qc]));

  const syncMutation = useMutation({
    mutationFn: productsApi.syncNuvemshop,
    onSuccess: (res) => {
      toast.success(`Sincronização concluída! ${res.processed || 0} produtos atualizados.`);
      qc.invalidateQueries({ queryKey: ["products"] });
    },
    onError: (error: Error) => toast.error(`Falha ao sincronizar: ${getFriendlyError(error)}`),
  });

  const [expandedRows, setExpandedRows] = useState<Set<string>>(new Set());

  function toggleRow(id: string) {
    setExpandedRows((prev) => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });
  }

  const products = data?.products ?? [];
  const hasFilters = debouncedSearch || category !== "all";

  return (
    <div className="page-shell page-fill motion-safe:animate-fade-in-up">
      <PageHeader
        title="Produtos"
        description="Catálogo, variações e estoque (o estoque é controlado pelo AuraSync)"
        actions={canSync ? (
          <Button variant="outline" size="sm" onClick={() => syncMutation.mutate()} disabled={syncMutation.isPending}>
            <RefreshCw className={`mr-1 h-4 w-4 ${syncMutation.isPending ? "animate-spin" : ""}`} />
            Sincronizar com a Nuvemshop
          </Button>
        ) : null}
      />

      <div className="row-fluid shrink-0">
        <div className="relative min-w-0 flex-[1_1_16rem]">
          <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
          <Input
            placeholder="Pesquisar por nome, SKU ou código..."
            aria-label="Pesquisar produtos"
            className="pl-9"
            value={search}
            onChange={(e) => { changeSearch(e.target.value); }}
          />
        </div>
        <Select
          value={category}
          onValueChange={(value) => { changeFilter(value === 'all' ? undefined : { category: value }); }}
        >
          <SelectTrigger className="min-w-[10rem] flex-[0_1_14rem]" aria-label="Filtrar por categoria">
            <SelectValue placeholder="Filtrar por categoria" />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value="all">Todas as categorias</SelectItem>
            {categories.map((cat) => (
              <SelectItem key={cat} value={cat}>{cat}</SelectItem>
            ))}
          </SelectContent>
        </Select>
      </div>

      <div className="flex items-center justify-between shrink-0">
        <p className="text-sm text-muted-foreground">
          {data ? `${data.total} resultado${data.total !== 1 ? "s" : ""}` : ""}
        </p>
      </div>

      <div className="list-frame">
        {isError ? (
          <div className="flex items-center justify-center py-16">
            <Alert variant="destructive" className="w-full max-w-lg">
              <AlertTriangle className="h-4 w-4" />
              <AlertTitle>Erro ao carregar produtos</AlertTitle>
              <AlertDescription>
                <Button variant="outline" size="sm" onClick={() => refetch()} className="mt-2">
                  Tentar novamente
                </Button>
              </AlertDescription>
            </Alert>
          </div>
        ) : products.length === 0 && !isLoading ? (
          <div className="flex flex-col items-center justify-center py-16 text-muted-foreground">
            <Package className="h-12 w-12 mb-4" />
            <p className="text-lg font-medium">Nenhum produto cadastrado</p>
            <p className="text-sm mb-4">
              {hasFilters ? "Tente ajustar os filtros." : "Nenhum produto cadastrado ainda. Sincronize com a Nuvemshop para começar."}
            </p>
          </div>
        ) : (
          // On phones the frame scrolls sideways instead of overlapping columns.
            <Table className="min-w-[640px] table-fixed">
              <TableHeader>
                <TableRow>
                  <TableHead className="w-10"><span className="sr-only">Expandir variações</span></TableHead>
                  <TableHead>Produto</TableHead>
                  <TableHead className="w-[18%]">Categoria</TableHead>
                  <TableHead className="w-[13%]">Situação</TableHead>
                  <TableHead
                    className="w-[17%]"
                    aria-sort={stockSort === "stock_desc" ? "descending" : stockSort === "stock_asc" ? "ascending" : "none"}
                  >
                    <button
                      type="button"
                      className={`-ml-2 inline-flex items-center gap-1 rounded-md px-2 py-1 transition-colors hover:bg-accent/60 hover:text-foreground ${stockSort ? "text-foreground" : ""}`}
                      onClick={toggleStockSort}
                      title={
                        stockSort === "stock_desc" ? "Maior estoque primeiro (clique para inverter)"
                          : stockSort === "stock_asc" ? "Menor estoque primeiro (clique para limpar)"
                            : "Ordenar por estoque"
                      }
                    >
                      Estoque
                      {stockSort === "stock_asc" ? (
                        <ArrowUp className="h-3.5 w-3.5" />
                      ) : stockSort === "stock_desc" ? (
                        <ArrowDown className="h-3.5 w-3.5" />
                      ) : (
                        <ArrowUpDown className="h-3.5 w-3.5 opacity-50" />
                      )}
                    </button>
                  </TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {isLoading ? (
                  Array.from({ length: 5 }).map((_, i) => (
                    <TableRow key={`skeleton-${i}`}>
                      <TableCell><Skeleton className="h-4 w-4" /></TableCell>
                      <TableCell>
                        <Skeleton className="h-4 w-48" />
                        <Skeleton className="h-3 w-32 mt-1" />
                      </TableCell>
                      <TableCell><Skeleton className="h-5 w-20 rounded-full" /></TableCell>
                      <TableCell><Skeleton className="h-5 w-16 rounded-full" /></TableCell>
                      <TableCell><Skeleton className="h-4 w-8" /></TableCell>
                    </TableRow>
                  ))
                ) : (
                products.map((product) => (
                  <Fragment key={product.id}>
                    <TableRow
                      key={`${product.id}-data`}
                      className="cursor-pointer transition-colors hover:bg-accent/20"
                      onClick={() => toggleRow(product.id)}
                    >
                      <TableCell>
                        <ChevronDown
                          className={`h-4 w-4 text-muted-foreground transition-transform ${
                            expandedRows.has(product.id) ? "rotate-180" : ""
                          }`}
                        />
                      </TableCell>
                      <TableCell className="py-2">
                        <div className="flex items-center gap-3">
                          <ProductThumb src={product.image_url} alt={product.name} />
                          <div className="min-w-0">
                            <div className="truncate font-medium">{product.name}</div>
                            <div className="truncate text-xs text-muted-foreground">
                              {variantSummary(product.variants)}
                            </div>
                          </div>
                        </div>
                      </TableCell>
                      <TableCell className="py-2.5">
                        <span className="truncate text-sm text-muted-foreground">{product.category || "Geral"}</span>
                      </TableCell>
                      <TableCell className="py-2.5">
                        <StatusBadge {...activeBadge(product.is_active)} dot />
                      </TableCell>
                      <TableCell className="py-2.5">
                        <StockIndicator quantity={totalStock(product.variants)} />
                      </TableCell>
                    </TableRow>
                    {expandedRows.has(product.id) && (
                      product.variants && product.variants.length > 0 ? (
                        <TableRow key={`${product.id}-variants`} className="hover:bg-accent/20">
                          <TableCell colSpan={5} className="p-0">
                            <div className="bg-muted/30 rounded-xl mx-4 my-2 p-4 animate-in fade-in slide-in-from-top-2 duration-200">
                              <table className="w-full table-fixed text-sm">
                                <thead>
                                  <tr className="border-b">
                                    <th className="h-12 px-4 text-left align-middle font-medium text-muted-foreground">Nome</th>
                                    <th className="h-12 px-4 text-left align-middle font-medium text-muted-foreground w-[100px]">SKU</th>
                                    <th className="h-12 px-4 text-left align-middle font-medium text-muted-foreground w-[110px]">Preço</th>
                                    <th className="h-12 px-4 text-left align-middle font-medium text-muted-foreground w-[130px]">Estoque</th>
                                    <th className="h-12 px-4 text-left align-middle font-medium text-muted-foreground w-[140px]">Dimensões</th>
                                  </tr>
                                </thead>
                                <tbody>
                                  {product.variants.map((variant) => (
                                    <tr key={variant.id} className="border-b last:border-0">
                                      <td className="p-4 align-middle font-medium text-muted-foreground">
                                        {variant.name || "Padrão"}
                                      </td>
                                      <td className="p-4 align-middle">
                                        <div className="flex items-center gap-1">
                                          {variant.sku ? (
                                            <span className="truncate font-mono text-xs">{variant.sku}</span>
                                          ) : (
                                            <span className="text-muted-foreground">-</span>
                                          )}
                                          {variant.has_promotional_price ? <StatusBadge tone="warning" label="Promoção" /> : null}
                                        </div>
                                      </td>
                                      <td className="p-4 align-middle tabular-nums">{formatCurrency(variant.price)}</td>
                                      <td className="p-4 align-middle">
                                        <StockIndicator quantity={variant.stock_quantity} />
                                      </td>
                                      <td className="p-4 align-middle">
                                        <DimensionsDisplay variant={variant} />
                                      </td>
                                    </tr>
                                  ))}
                                </tbody>
                              </table>
                            </div>
                          </TableCell>
                        </TableRow>
                      ) : (
                        <TableRow key={`${product.id}-novariants`} className="hover:bg-accent/20">
                          <TableCell colSpan={5} className="p-0">
                            <div className="bg-muted/30 rounded-xl mx-4 my-2 p-4 text-sm text-muted-foreground animate-in fade-in slide-in-from-top-2 duration-200">
                              Nenhuma variação cadastrada
                            </div>
                          </TableCell>
                        </TableRow>
                      )
                    )}
                  </Fragment>
                )))}
            </TableBody>
          </Table>
        )}
      </div>

      {data && (
        <DataTablePagination
          page={data.page}
          limit={data.limit}
          total={data.total}
          onPageChange={setPage}
          onLimitChange={changeLimit}
        />
      )}
    </div>
  );
}
