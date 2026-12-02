import { describe, it, expect } from 'vitest';
import { totalStock, nextStockSort, stockLevel, variantSummary } from './stock';
import type { ProductVariant } from '@/types';

const vars = (qs: (number | null)[]): ProductVariant[] =>
  qs.map((q, i) => ({ id: `v${i}`, stock_quantity: q ?? 0 } as unknown as ProductVariant));

describe('totalStock', () => {
  it('soma as quantidades das variantes', () => {
    expect(totalStock(vars([1, 2, 3]))).toBe(6);
  });
  it('trata arrays vazios, null e undefined', () => {
    expect(totalStock([])).toBe(0);
    expect(totalStock(null)).toBe(0);
    expect(totalStock(undefined)).toBe(0);
  });
});

describe('variantSummary', () => {
  it('resume as variações em vez de repetir o slug', () => {
    expect(variantSummary([{ sku: 'COL-1' } as ProductVariant])).toBe('SKU COL-1');
    expect(variantSummary([{ sku: null } as unknown as ProductVariant])).toBe('1 variação');
    expect(variantSummary(vars([1, 2, 3]))).toBe('3 variações');
    expect(variantSummary(null)).toBe('Sem variações');
  });
});

describe('stockLevel', () => {
  it('classifica o estoque, incluindo venda além do estoque (negativo)', () => {
    expect(stockLevel(11)).toBe('ok');
    expect(stockLevel(10)).toBe('low');
    expect(stockLevel(5)).toBe('low');
    expect(stockLevel(4)).toBe('restock');
    expect(stockLevel(0)).toBe('restock');
    expect(stockLevel(-1)).toBe('oversold');
  });
});

describe('nextStockSort', () => {
  it('começa do maior para o menor estoque, depois inverte e por fim limpa', () => {
    expect(nextStockSort(null)).toBe('stock_desc');
    expect(nextStockSort('stock_desc')).toBe('stock_asc');
    expect(nextStockSort('stock_asc')).toBeNull();
  });
});