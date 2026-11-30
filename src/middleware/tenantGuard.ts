export type PlanTier = 'basic' | 'pro' | 'enterprise';

export interface TenantContext {
  tenantId: string;
  planTier: PlanTier;
  role: 'admin' | 'member';
}

export function requireTenantContext(ctx?: Partial<TenantContext> | null): TenantContext {
  if (!ctx || !ctx.tenantId || typeof ctx.tenantId !== 'string' || ctx.tenantId.trim() === '') {
    throw new Error('TENANT_CONTEXT_REQUIRED: Missing or empty tenantId');
  }
  return {
    tenantId: ctx.tenantId.trim(),
    planTier: ctx.planTier ?? 'basic',
    role: ctx.role ?? 'member',
  };
}

export function assertSameTenant(recordTenantId: string, activeTenantId: string): void {
  if (!recordTenantId || recordTenantId !== activeTenantId) {
    throw new Error('TENANT_MISMATCH: Cross-tenant access denied');
  }
}

export function assertProOrEnterprise(planTier: PlanTier, featureName = 'this feature'): void {
  if (planTier === 'basic') {
    throw new Error(`PLAN_UPGRADE_REQUIRED: Basic plan cannot access ${featureName}`);
  }
}
