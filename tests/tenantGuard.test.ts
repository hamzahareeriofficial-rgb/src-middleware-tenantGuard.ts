import { strict as assert } from 'node:assert';
import { requireTenantContext, assertSameTenant, assertProOrEnterprise } from '../src/middleware/tenantGuard';
import { OrdersRepository } from '../src/db/ordersRepo';

function runTests() {
  // 1. Missing or empty tenantId must fail
  assert.throws(() => requireTenantContext({}), /TENANT_CONTEXT_REQUIRED/);
  assert.throws(() => requireTenantContext({ tenantId: '   ' }), /TENANT_CONTEXT_REQUIRED/);

  // 2. Valid context defaults planTier to 'basic'
  const ctxA = requireTenantContext({ tenantId: 'tenant-a' });
  assert.equal(ctxA.tenantId, 'tenant-a');
  assert.equal(ctxA.planTier, 'basic');

  // 3. Cross-tenant access must fail
  assert.throws(() => assertSameTenant('tenant-a', 'tenant-b'), /TENANT_MISMATCH/);

  // 4. Orders isolation between tenants
  const repo = new OrdersRepository();
  repo.createOrder({ tenantId: 'tenant-a', planTier: 'pro' }, { id: 'ord-1', item: 'Book', amount: 500 });
  repo.createOrder({ tenantId: 'tenant-b', planTier: 'pro' }, { id: 'ord-2', item: 'Pen', amount: 100 });

  assert.equal(repo.listRecentOrders({ tenantId: 'tenant-a' }).length, 1);
  assert.equal(repo.listRecentOrders({ tenantId: 'tenant-a' })[0].id, 'ord-1');
  assert.throws(() => repo.getOrderById({ tenantId: 'tenant-a' }, 'ord-2'), /TENANT_MISMATCH/);

  // 5. Basic plan cannot export CSV
  assert.throws(() => repo.exportOrdersCsv({ tenantId: 'tenant-a', planTier: 'basic' }), /PLAN_UPGRADE_REQUIRED/);

  // 6. Pro plan can export CSV
  const csv = repo.exportOrdersCsv({ tenantId: 'tenant-a', planTier: 'pro' });
  assert.ok(csv.includes('ord-1'));

  // 7. Duplicate idempotencyKey returns existing order without duplicating
  const first = repo.createOrder(
    { tenantId: 'tenant-a', planTier: 'pro' },
    { id: 'ord-dup-1', item: 'Shirt', amount: 1200, idempotencyKey: 'key-123' }
  );
  const second = repo.createOrder(
    { tenantId: 'tenant-a', planTier: 'pro' },
    { id: 'ord-dup-2', item: 'Shirt', amount: 1200, idempotencyKey: 'key-123' }
  );
  assert.equal(first.id, second.id);
  assert.equal(repo.listRecentOrders({ tenantId: 'tenant-a' }).length, 2);

  console.log('ALL TESTS PASSED SUCCESSFULLY!');
}

runTests();
