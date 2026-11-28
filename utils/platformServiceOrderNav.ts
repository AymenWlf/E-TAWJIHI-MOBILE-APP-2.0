import type { Href } from 'expo-router';

import type { PlatformServiceWhatsAppOrderInput } from '@/utils/platformServiceWhatsAppOrder';

export type PlatformServiceOrderRouteParams = {
  serviceName: string;
  serviceSlug?: string;
  priceLabel?: string;
  intent?: 'order' | 'upgrade';
  /** Plusieurs services (panier) — JSON stringifié */
  servicesJson?: string;
};

/** Route formulaire commande service (remplace l’ouverture WhatsApp directe). */
export function buildPlatformServiceOrderHref(
  service: PlatformServiceWhatsAppOrderInput,
): Href {
  const q = new URLSearchParams();
  q.set('serviceName', (service.name || '').trim() || 'Service');
  if (service.slug?.trim()) q.set('serviceSlug', service.slug.trim());
  if (service.priceLabel?.trim()) q.set('priceLabel', service.priceLabel.trim());
  if (service.intent === 'upgrade') q.set('intent', 'upgrade');
  return `/boutique/service-order?${q.toString()}` as Href;
}

export function buildPlatformServicesOrderHref(
  services: PlatformServiceWhatsAppOrderInput[],
): Href {
  const list = services.filter((s) => (s.name || '').trim());
  if (list.length === 0) {
    return '/boutique/service-order' as Href;
  }
  if (list.length === 1) {
    return buildPlatformServiceOrderHref(list[0]);
  }
  const q = new URLSearchParams();
  q.set('serviceName', list.map((s) => s.name.trim()).join(', '));
  q.set(
    'servicesJson',
    JSON.stringify(
      list.map((s) => ({
        name: s.name,
        slug: s.slug ?? null,
        priceLabel: s.priceLabel ?? null,
        intent: s.intent ?? 'order',
      })),
    ),
  );
  if (list.some((s) => s.intent === 'upgrade')) q.set('intent', 'upgrade');
  return `/boutique/service-order?${q.toString()}` as Href;
}
