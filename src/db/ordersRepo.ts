import { assertProOrEnterprise, assertSameTenant, requireTenantContext, TenantContext } from '../middleware/tenantGuard';

export interface OrderRecord {
  id: string;
  tenantId: string;
  item: string;
  amount: number;
  idempotencyKey?: string;
  createdAt: string;
}

export class OrdersRepository {
  private orders: OrderRecord[] = [];
  private seenIdempotencyKeys = new Set<string>();

  createOrder(
    rawCtx: Partial<TenantContext> | null | undefined,
    input: { id: string; item: string; amount: number; idempotencyKey?: string }
  ): OrderRecord {
    const ctx = requireTenantContext(rawCtx);

    if (input.idempotencyKey) {
      const compositeKey = `${ctx.tenantId}:${input.idempotencyKey}`;
      if (this.seenIdempotencyKeys.has(compositeKey)) {
        const existing = this.orders.find(
          (o) => o.tenantId === ctx.tenantId && o.idempotencyKey === input.idempotencyKey
        );
        if (existing) {
          return existing;
        }
      }
      this.seenIdempotencyKeys.add(compositeKey);
    }

    const record: OrderRecord = {
      id: input.id,
      tenantId: ctx.tenantId,
      item: input.item,
      amount: input.amount,
      idempotencyKey: input.idempotencyKey,
      createdAt: new Date().toISOString(),
    };

    this.orders.push(record);
    return record;
  }

  listRecentOrders(rawCtx: Partial<TenantContext> | null | undefined): OrderRecord[] {
    const ctx = requireTenantContext(rawCtx);
    return this.orders.filter((o) => o.tenantId === ctx.tenantId);
  }

  exportOrdersCsv(rawCtx: Partial<TenantContext> | null | undefined): string {
    const ctx = requireTenantContext(rawCtx);
    assertProOrEnterprise(ctx.planTier, 'CSV order export');

    const rows = this.listRecentOrders(ctx);
    const header = 'id,tenantId,item,amount,createdAt';
    const body = rows.map((r) => `${r.id},${r.tenantId},${r.item},${r.amount},${r.createdAt}`);
    return [header, ...body].join('\n');
  }

  getOrderById(rawCtx: Partial<TenantContext> | null | undefined, orderId: string): OrderRecord {
    const ctx = requireTenantContext(rawCtx);
    const found = this.orders.find((o) => o.id === orderId);
    if (!found) {
      throw new Error('ORDER_NOT_FOUND');
    }
    assertSameTenant(found.tenantId, ctx.tenantId);
    return found;
  }
}
