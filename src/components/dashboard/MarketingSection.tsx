import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table';
import { Badge } from '@/components/ui/badge';
import { Skeleton } from '@/components/ui/skeleton';
import { formatCurrency, storefrontLabel, paymentMethodLabel, utmSourceLabel, utmMediumLabel } from '@/lib/formatters';
import { BarChart, Bar, XAxis, YAxis, CartesianGrid, Tooltip, PieChart, Pie, Cell, ResponsiveContainer } from 'recharts';
import type { MarketingResponse } from '@/types';
import { campaignLabel, categoricalColors } from '@/lib/dashboard';

interface MarketingSectionProps {
  data?: MarketingResponse;
  isLoading: boolean;
}

function utmCampaignLabel(camp: { campaign: string | null; source?: string | null; medium?: string | null }): string {
  if (camp.campaign) return campaignLabel(camp.campaign);
  if (camp.source || camp.medium) {
    return [utmSourceLabel(camp.source), utmMediumLabel(camp.medium)].filter(Boolean).join(' / ');
  }
  return 'Orgânico/Direto';
}

export default function MarketingSection({ data, isLoading }: MarketingSectionProps) {
  const campaignTotalRevenue = data?.by_campaign?.reduce((s, c) => s + c.revenue, 0) ?? 0;
  const campaignTotalOrders = data?.by_campaign?.reduce((s, c) => s + c.orders, 0) ?? 0;
  const overallAOV = campaignTotalOrders > 0 ? campaignTotalRevenue / campaignTotalOrders : 0;
  const storefrontData = (data?.by_storefront ?? []).map((s) => ({ ...s, storefront: storefrontLabel(s.storefront) }));

  return (
    <div className="space-y-6">
      <h2 className="border-b pb-2 text-lg font-semibold tracking-tight">Marketing</h2>
      <div className="grid-fluid [--min:26rem]">
        {/* Storefronts */}
        <Card>
          <CardHeader><CardTitle>Vendas por canal</CardTitle></CardHeader>
          <CardContent>
            {isLoading ? <Skeleton className="chart-box-sm" /> : !storefrontData.length ? <p className="text-muted-foreground text-center py-8">Sem dados</p> : (
              <div className="chart-box-sm">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={storefrontData} layout="vertical" margin={{ left: 8, right: 8 }}>
                  <CartesianGrid strokeDasharray="3 3" />
                  <XAxis type="number" />
                  <YAxis type="category" dataKey="storefront" width={70} tick={{ fontSize: 12 }} />
                  <Tooltip formatter={(value: number) => [value, 'Pedidos']} />
                  <Bar dataKey="orders" fill="hsl(var(--primary))" radius={[0, 4, 4, 0]} />
                </BarChart>
              </ResponsiveContainer>
              </div>
            )}
          </CardContent>
        </Card>

        {/* Payment Methods */}
        <Card>
          <CardHeader><CardTitle>Formas de pagamento</CardTitle></CardHeader>
          <CardContent>
            {isLoading ? <Skeleton className="chart-box-sm" /> : !data?.by_payment_method?.length ? <p className="text-muted-foreground text-center py-8">Sem dados</p> : (
              (() => {
                const total = data.by_payment_method.reduce((s, e) => s + e.orders, 0);
                return (
                  <div className="row-fluid items-center">
                    <div className="chart-box-sm min-w-0 flex-[1_1_12rem]">
                    <ResponsiveContainer width="100%" height="100%">
                      <PieChart>
                        <Pie
                          data={data.by_payment_method}
                          dataKey="orders"
                          nameKey="method"
                          cx="50%"
                          cy="50%"
                          outerRadius="88%"
                          innerRadius="58%"
                        >
                          {data.by_payment_method.map((entry, i) => (
                            <Cell key={entry.method ?? i} fill={categoricalColors[i % categoricalColors.length]} />
                          ))}
                        </Pie>
                        <Tooltip formatter={(value: number, name: string) => [`${value} pedidos`, paymentMethodLabel(name)]} />
                      </PieChart>
                    </ResponsiveContainer>
                    </div>
                    <ul className="panel-scroll min-w-0 flex-[1_1_12rem] space-y-2">
                      {data.by_payment_method.map((entry, i) => {
                        const pct = total > 0 ? (entry.orders / total) * 100 : 0;
                        return (
                          <li key={i} className="flex items-center justify-between gap-3 text-sm">
                            <span className="flex items-center gap-2 min-w-0">
                              <span className="h-2.5 w-2.5 rounded-full shrink-0" style={{ backgroundColor: categoricalColors[i % categoricalColors.length] }} />
                              <span>{paymentMethodLabel(entry.method)}</span>
                            </span>
                            <span className="text-muted-foreground shrink-0 tabular-nums">
                              {entry.orders} ({pct.toFixed(1).replace('.', ',')}%)
                            </span>
                          </li>
                        );
                      })}
                    </ul>
                  </div>
                );
              })()
            )}
          </CardContent>
        </Card>

        {/* Campaigns */}
        <Card className="flex flex-col">
          <CardHeader><CardTitle>Campanhas</CardTitle></CardHeader>
          <CardContent className="flex-1 min-h-0">
            {isLoading ? <Skeleton className="chart-box-sm" /> : !data?.by_campaign?.length ? <p className="text-muted-foreground text-center py-8">Sem dados</p> : (
              <div className="panel-scroll">
                <Table>
                  <TableHeader>
                    <TableRow>
                      <TableHead>Campanha</TableHead>
                      <TableHead className="text-right">Pedidos</TableHead>
                      <TableHead className="text-right">Receita</TableHead>
                      <TableHead className="text-right">Ticket médio</TableHead>
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {data.by_campaign.map((camp, i) => (
                      <TableRow key={i}>
                        <TableCell>{utmCampaignLabel(camp)}</TableCell>
                        <TableCell className="text-right tabular-nums">{camp.orders}</TableCell>
                        <TableCell className="text-right tabular-nums">{formatCurrency(camp.revenue)}</TableCell>
                        <TableCell className={`text-right font-medium tabular-nums ${camp.aov > overallAOV ? 'text-success' : ''}`}>{formatCurrency(camp.aov)}</TableCell>
                      </TableRow>
                    ))}
                  </TableBody>
                </Table>
                <p className="mt-2 text-xs text-muted-foreground">
                  Em verde: ticket médio acima da média geral das campanhas ({formatCurrency(overallAOV)}).
                </p>
              </div>
            )}
          </CardContent>
        </Card>

        {/* UTM Sources */}
        <Card>
          <CardHeader><CardTitle>Origem do tráfego (UTM)</CardTitle></CardHeader>
          <CardContent>
            {isLoading ? <Skeleton className="chart-box-sm" /> : !data?.by_source?.length ? <p className="text-muted-foreground text-center py-8">Sem dados</p> : (
              <div className="panel-scroll">
                <Table>
                  <TableHeader>
                    <TableRow>
                      <TableHead>Fonte</TableHead>
                      <TableHead>Mídia</TableHead>
                      <TableHead className="text-right">Pedidos</TableHead>
                      <TableHead className="text-right">Receita</TableHead>
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {[...data.by_source].sort((a, b) => b.revenue - a.revenue).map((src, i) => (
                      <TableRow key={i}>
                        <TableCell>{utmSourceLabel(src.source)}</TableCell>
                        <TableCell>{utmMediumLabel(src.medium)}</TableCell>
                        <TableCell className="text-right">{src.orders}</TableCell>
                        <TableCell className="text-right">{formatCurrency(src.revenue)}</TableCell>
                      </TableRow>
                    ))}
                  </TableBody>
                </Table>
              </div>
            )}
          </CardContent>
        </Card>

        {/* Provinces */}
        <Card className="col-span-full">
          <CardHeader><CardTitle>Vendas por estado</CardTitle></CardHeader>
          <CardContent>
            {isLoading ? <Skeleton className="chart-box-sm" /> : !data?.by_province?.length ? <p className="text-muted-foreground text-center py-8">Sem dados</p> : (
              <div className="panel-scroll">
                <Table>
                  <TableHeader>
                    <TableRow>
                      <TableHead>Estado</TableHead>
                      <TableHead className="text-right">Pedidos</TableHead>
                      <TableHead className="text-right">Receita</TableHead>
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {[...data.by_province].sort((a, b) => b.orders - a.orders).map((prov, i) => (
                      <TableRow key={i}>
                        <TableCell className="font-medium">{prov.province || 'Não informado'}</TableCell>
                        <TableCell className="text-right">{prov.orders}</TableCell>
                        <TableCell className="text-right">{formatCurrency(prov.revenue)}</TableCell>
                      </TableRow>
                    ))}
                  </TableBody>
                </Table>
              </div>
            )}
          </CardContent>
        </Card>
      </div>
    </div>
  );
}
