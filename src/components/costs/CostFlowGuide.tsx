import { Boxes, CalendarCheck, Layers, ShoppingBag } from 'lucide-react';

const steps = [
  { icon: Layers, title: 'Componentes', text: 'O que custa: embalagem, etiqueta, taxa, frete, custos fixos do mês.' },
  { icon: Boxes, title: 'Subgrupos e produtos', text: 'Onde cada custo se aplica: a um grupo de produtos ou a um produto.' },
  { icon: ShoppingBag, title: 'Cada venda', text: 'O custo é calculado e congelado no pedido, com lucro e margem.' },
  { icon: CalendarCheck, title: 'Fechamento do mês', text: 'Os custos fixos do mês são divididos entre os pedidos daquele mês.' },
];

/** How the cost model fits together, shown above the tabs. */
export function CostFlowGuide() {
  // Two lists of two steps: 4 in a row, 2×2 or 1 per row depending on the width, never 3 + 1.
  const pairs = [steps.slice(0, 2), steps.slice(2)];
  return (
    <div className="grid-fluid [--min:30rem]" role="group" aria-label="Como os custos são calculados">
      {pairs.map((pair, p) => (
        <ol key={p} start={p * 2 + 1} className="grid-fluid [--min:14rem]">
          {pair.map((step, i) => (
            <li key={step.title} className="relative flex gap-3 rounded-lg border bg-card p-3">
              <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-accent text-accent-foreground">
                <step.icon className="h-4 w-4" aria-hidden />
              </span>
              <div className="min-w-0">
                <p className="text-sm font-semibold">
                  <span className="mr-1 text-muted-foreground">{p * 2 + i + 1}.</span>
                  {step.title}
                </p>
                <p className="mt-0.5 text-xs text-muted-foreground">{step.text}</p>
              </div>
            </li>
          ))}
        </ol>
      ))}
    </div>
  );
}
