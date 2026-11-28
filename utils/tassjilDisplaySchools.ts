import type { TassjilSchool } from '@/types/tassjilSchoolChoices';
import {
  evaluateEligibilityByFiliere,
  type EligibilityProfile,
} from '@/utils/eligibility';

function resolveEstablishmentId(school: TassjilSchool): number {
  const raw = school.dev2EstablishmentId ?? school.etablissementId ?? school.schoolId;
  const n = typeof raw === 'number' ? raw : Number.parseInt(String(raw ?? ''), 10);
  return Number.isFinite(n) && n > 0 ? n : 0;
}

/** Clé de dédoublonnage : Dev2 id, sinon CRM id (écoles spéciales sans fiche Dev2). */
function resolveDedupKey(school: TassjilSchool): string {
  const dev2 = resolveEstablishmentId(school);
  if (dev2 > 0) return `d:${dev2}`;
  const crmRaw = school.crmEstablishmentId;
  const crm =
    typeof crmRaw === 'number' ? crmRaw : Number.parseInt(String(crmRaw ?? ''), 10);
  if (Number.isFinite(crm) && crm > 0) return `c:${crm}`;
  const id = String(school.id ?? '').trim();
  return id !== '' ? `i:${id}` : `r:${school.schoolName}`;
}

export function hasTassjilSchoolActivity(school: TassjilSchool): boolean {
  const inscription = (school.statut_inscription ?? '').trim();
  const suivi = (school.statut_suivi ?? '').trim();
  return inscription !== '' || suivi !== '';
}

/** Éligible à l'affichage : critères filière/spécialités OK ou établissement sans critère. */
export function isTassjilSchoolEligible(
  school: TassjilSchool,
  profile: EligibilityProfile | null | undefined,
): boolean {
  const filieres = school.filieresAcceptees ?? [];
  if (filieres.length === 0) {
    return true;
  }

  const verdict = evaluateEligibilityByFiliere({ filieresAcceptees: filieres }, profile);

  return verdict !== 'not_eligible';
}

function mergeSchoolRows(primary: TassjilSchool, secondary: TassjilSchool): TassjilSchool {
  const statutInscription =
    (primary.statut_inscription ?? '').trim() ||
    (secondary.statut_inscription ?? '').trim() ||
    null;
  const statutSuivi =
    (primary.statut_suivi ?? '').trim() || (secondary.statut_suivi ?? '').trim() || null;

  return {
    ...secondary,
    ...primary,
    isSelected: primary.isSelected || secondary.isSelected,
    statut_inscription: statutInscription,
    statut_suivi: statutSuivi,
    campagne: primary.campagne || secondary.campagne || null,
    specialKind: primary.specialKind || secondary.specialKind || null,
    crmEstablishmentId: primary.crmEstablishmentId ?? secondary.crmEstablishmentId ?? null,
    dev2EstablishmentId: primary.dev2EstablishmentId ?? secondary.dev2EstablishmentId ?? null,
    hasDev2Fiche: Boolean(primary.hasDev2Fiche || secondary.hasDev2Fiche),
    filieresAcceptees: primary.filieresAcceptees?.length
      ? primary.filieresAcceptees
      : secondary.filieresAcceptees,
    specialitesBacMissionAcceptees: primary.specialitesBacMissionAcceptees?.length
      ? primary.specialitesBacMissionAcceptees
      : secondary.specialitesBacMissionAcceptees,
  };
}

/**
 * Fusionne panier sélectionné + écoles disponibles (dédoublonnage par établissement).
 */
export function mergeAllTassjilSchools(
  selected: TassjilSchool[],
  available: TassjilSchool[] | undefined,
): TassjilSchool[] {
  const byKey = new Map<string, TassjilSchool>();

  for (const school of selected) {
    byKey.set(resolveDedupKey(school), school);
  }

  for (const school of available ?? []) {
    const key = resolveDedupKey(school);
    const existing = byKey.get(key);
    if (existing) {
      byKey.set(key, mergeSchoolRows(existing, school));
    } else {
      byKey.set(key, school);
    }
  }

  return Array.from(byKey.values());
}

/** TOP : écoles sélectionnées ; PLUS : panier + catalogue Mes étudiants. */
export function buildTassjilDisplaySchools(
  selected: TassjilSchool[],
  available: TassjilSchool[] | undefined,
  displayMode: 'full_catalog' | 'selected_only' = 'full_catalog',
): TassjilSchool[] {
  if (displayMode === 'selected_only') {
    return [...selected];
  }
  return mergeAllTassjilSchools(selected, available);
}

/** @deprecated Utiliser mergeAllTassjilSchools + filtre éligibilité côté UI. */
export function mergeTassjilDisplaySchools(
  selected: TassjilSchool[],
  available: TassjilSchool[] | undefined,
  profile?: EligibilityProfile | null,
): TassjilSchool[] {
  const all = mergeAllTassjilSchools(selected, available);
  if (!profile) {
    return all;
  }
  return all.filter((school) => isTassjilSchoolEligible(school, profile));
}

export function filterTassjilSchoolsByEligibility(
  schools: TassjilSchool[],
  eligibleOnly: boolean,
  profile: EligibilityProfile | null | undefined,
): TassjilSchool[] {
  if (!eligibleOnly) {
    return schools;
  }
  return schools.filter((school) => isTassjilSchoolEligible(school, profile));
}
