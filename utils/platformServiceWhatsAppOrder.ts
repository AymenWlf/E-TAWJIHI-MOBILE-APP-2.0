import { router } from 'expo-router';

import {
  ETAWJIHI_SUPPORT_WHATSAPP_WA_DIGITS,
  phoneToWhatsAppWaDigits,
} from '@/constants/etawjihiWhatsApp';
import { getAuthToken } from '@/services/auth';
import { fetchAssignedCommercialAgent } from '@/services/mobileServiceOrder';
import { openWhatsAppChat } from '@/utils/openWhatsApp';
import {
  buildPlatformServiceOrderHref,
  buildPlatformServicesOrderHref,
} from '@/utils/platformServiceOrderNav';
import {
  platformServiceActivePromotionalPrice,
  platformServiceCurrency,
} from '@/utils/platformServicePrice';
import { formatShopPrice } from '@/utils/shopFormatPrice';

export type PlatformServiceWhatsAppOrderInput = {
  name: string;
  slug?: string | null;
  price?: string | null;
  promotionalPrice?: string | null;
  promotionDeadlineAt?: string | null;
  currency?: string | null;
  intent?: 'order' | 'upgrade';
  /** Prix déjà formaté (upgrade compris). Sinon le prix catalogue est calculé. */
  priceLabel?: string | null;
};

/** Message prérempli WhatsApp pour commander un service plateforme. */
export function buildPlatformServiceWhatsAppOrderMessage(
  service: PlatformServiceWhatsAppOrderInput,
  locale: 'fr' | 'ar' = 'fr',
): string {
  const name = (service.name || (locale === 'ar' ? 'هذه الخدمة' : 'ce service')).trim();
  const list = service.price ?? '';
  const sale = service.promotionalPrice ?? null;
  const hasPromo = Boolean(
    platformServiceActivePromotionalPrice(list, sale, service.promotionDeadlineAt),
  );
  const unit = hasPromo && sale ? sale : list;
  const cur = platformServiceCurrency(service.currency ?? '');
  const priceLabel =
    service.priceLabel?.trim() ||
    (unit ? formatShopPrice(unit, cur, { minimumFractionDigits: 0, maximumFractionDigits: 0 }) : '');
  const upgrade = service.intent === 'upgrade';

  if (locale === 'ar') {
    const lines = [
      upgrade
        ? `السلام عليكم، أرغب في ترقية باقتي إلى خدمة « ${name} ».`
        : `السلام عليكم، أرغب في طلب خدمة « ${name} ».`,
    ];
    if (priceLabel) {
      lines.push(`السعر المعروض : ${priceLabel}.`);
    }
    lines.push('شكرًا لتأكيد طرق الدفع.');
    return lines.join('\n');
  }

  const lines = [
    upgrade
      ? `Salam, je souhaite faire un upgrade vers le service « ${name} ».`
      : `Salam, je souhaite commander le service « ${name} ».`,
  ];
  if (priceLabel) {
    lines.push(`Prix indiqué : ${priceLabel}.`);
  }
  lines.push('Merci de me confirmer les modalités.');
  return lines.join('\n');
}

export function platformServiceWhatsAppOrderPhoneDigits(): string {
  return ETAWJIHI_SUPPORT_WHATSAPP_WA_DIGITS;
}

/** Agent principal du compte, sinon 06 55 69 06 32. */
async function resolveUpgradeWhatsAppDigits(): Promise<string> {
  try {
    const token = await getAuthToken();
    if (!token) return ETAWJIHI_SUPPORT_WHATSAPP_WA_DIGITS;
    const data = await fetchAssignedCommercialAgent(token);
    const agent = data.assignedAgent;
    const digits =
      (agent?.whatsappWaDigits || '').trim() ||
      phoneToWhatsAppWaDigits(agent?.numeroWhatsapp || agent?.tel || '') ||
      (data.fallbackWhatsappWaDigits || '').trim() ||
      phoneToWhatsAppWaDigits(data.fallbackWhatsapp || '') ||
      '';
    if (digits.length >= 9) return digits;
  } catch {
    /* fallback support */
  }
  return ETAWJIHI_SUPPORT_WHATSAPP_WA_DIGITS;
}

async function openUpgradeOnWhatsApp(
  services: PlatformServiceWhatsAppOrderInput[],
  locale: 'fr' | 'ar',
): Promise<void> {
  const list = services.filter((s) => (s.name || '').trim());
  if (list.length === 0) return;
  const message =
    list.length === 1
      ? buildPlatformServiceWhatsAppOrderMessage(list[0], locale)
      : list.map((s) => buildPlatformServiceWhatsAppOrderMessage({ ...s, intent: 'upgrade' }, locale)).join('\n\n');
  const phoneWaDigits = await resolveUpgradeWhatsAppDigits();
  await openWhatsAppChat({ message, phoneWaDigits });
}

/**
 * Commande → formulaire CRM + remerciement WhatsApp.
 * Upgrade → WhatsApp direct vers l’agent principal (sinon 0655…).
 */
export function openPlatformServiceWhatsAppOrder(
  service: PlatformServiceWhatsAppOrderInput,
  locale: 'fr' | 'ar' = 'fr',
): void {
  if (service.intent === 'upgrade') {
    void openUpgradeOnWhatsApp([service], locale);
    return;
  }
  router.push(buildPlatformServiceOrderHref(service));
}

export function openPlatformServicesWhatsAppOrder(
  services: PlatformServiceWhatsAppOrderInput[],
  locale: 'fr' | 'ar' = 'fr',
): void {
  const list = services.filter((s) => (s.name || '').trim());
  if (list.length === 0) return;

  const allUpgrades = list.every((s) => s.intent === 'upgrade');
  if (allUpgrades) {
    void openUpgradeOnWhatsApp(list, locale);
    return;
  }

  // Panier mixte ou commandes : formulaire (lead CRM).
  router.push(buildPlatformServicesOrderHref(list));
}
