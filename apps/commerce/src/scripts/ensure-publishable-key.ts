import type { ExecArgs } from '@medusajs/framework/types';
import { Modules } from '@medusajs/framework/utils';

export default async function ensurePublishableKey({ container }: ExecArgs) {
  const apiKeyService = container.resolve(Modules.API_KEY);
  const existing = await apiKeyService.listApiKeys({ type: 'publishable' });

  if (existing.length > 0 && existing[0]?.token) {
    console.log(`PUBLISHABLE_KEY=${existing[0].token}`);
    return;
  }

  const created = await apiKeyService.createApiKeys({
    title: 'Ascent Storefront Phase 1 PoC',
    type: 'publishable',
    created_by: 'phase1_poc_seed',
  });
  console.log(`PUBLISHABLE_KEY=${created.token}`);
}
