import { buildApiUrl } from '@/constants/api';
import { httpGetJson, httpPostJson } from '@/services/http';

export type MobileAssignedAgent = {
  id?: number | null;
  prenom?: string | null;
  nom?: string | null;
  tel?: string | null;
  numeroWhatsapp?: string | null;
  whatsappWaDigits?: string | null;
  source?: string;
};

export type MobileServiceOrderSubmitPayload = {
  nom_prenom: string;
  telephone: string;
  email?: string;
  tuteur_eleve?: 'tuteur' | 'eleve';
  niveau_etude: string;
  annee_bac: string;
  filiere_bac?: string;
  type_ecole?: 'Public' | 'Privé';
  type_bac?: 'mission' | 'normal';
  specialites_mission?: string;
  ville?: string;
  besoin_orientation?: boolean;
  besoin_test?: boolean;
  besoin_notification?: boolean;
  besoin_inscription?: boolean;
  service_name?: string;
  service_slug?: string;
  service_price_label?: string;
  intent?: 'order' | 'upgrade';
  notes?: string;
};

export type MobileServiceOrderSubmitResponse = {
  success: boolean;
  message: string;
  assignedAgent?: MobileAssignedAgent | null;
  whatsappWaDigits?: string | null;
};

export type MobileAssignedAgentResponse = {
  success: boolean;
  data: {
    assignedAgent: MobileAssignedAgent | null;
    fallbackWhatsapp: string;
    fallbackWhatsappWaDigits: string;
  };
};

export async function fetchAssignedCommercialAgent(
  accessToken: string,
): Promise<MobileAssignedAgentResponse['data']> {
  const url = buildApiUrl('/api/mobile/service-order/assigned-agent');
  const res = await httpGetJson<MobileAssignedAgentResponse>(url, {
    headers: { Authorization: `Bearer ${accessToken}` },
  });
  return (
    res.data ?? {
      assignedAgent: null,
      fallbackWhatsapp: '0655690632',
      fallbackWhatsappWaDigits: '212655690632',
    }
  );
}

export async function submitMobileServiceOrder(
  accessToken: string,
  payload: MobileServiceOrderSubmitPayload,
): Promise<MobileServiceOrderSubmitResponse> {
  const url = buildApiUrl('/api/mobile/service-order/submit');
  return httpPostJson<MobileServiceOrderSubmitResponse, MobileServiceOrderSubmitPayload>(url, payload, {
    headers: { Authorization: `Bearer ${accessToken}` },
  });
}
