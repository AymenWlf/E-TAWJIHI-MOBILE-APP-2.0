import FontAwesome from '@expo/vector-icons/FontAwesome';
import { router, useLocalSearchParams } from 'expo-router';
import { StatusBar } from 'expo-status-bar';
import { useCallback, useEffect, useMemo, useState, type ReactNode } from 'react';
import {
  ActivityIndicator,
  Alert,
  KeyboardAvoidingView,
  Linking,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native';
import { SafeAreaView, useSafeAreaInsets } from 'react-native-safe-area-context';

import {
  SearchablePickSheet,
  type SearchablePickItem,
} from '@/components/schools/SearchablePickSheet';
import {
  BAC_TYPES,
  FILIERE_BAC_OPTIONS,
  NIVEAU_ETUDE_OPTIONS,
  SPECIALITES_MISSION,
  SPECIALITES_MISSION_LABELS,
} from '@/constants/academicSetup';
import {
  ETAWJIHI_SUPPORT_WHATSAPP_WA_DIGITS,
  formatMoroccoPhoneDisplay,
  phoneToWhatsAppWaDigits,
} from '@/constants/etawjihiWhatsApp';
import { useAuth } from '@/contexts/AuthContext';
import { useLocale } from '@/contexts/LocaleContext';
import {
  submitMobileServiceOrder,
  type MobileAssignedAgent,
} from '@/services/mobileServiceOrder';
import { listCities } from '@/services/referenceData';
import { getUserProfile } from '@/services/userProfile';
import { brand, radius, spacing } from '@/theme/tokens';
import {
  anneesBacOptionsForLocale,
  formatBacAnneePickerLabel,
} from '@/utils/bacSchoolYearLabels';
import { openWhatsAppChat } from '@/utils/openWhatsApp';
import { buildPlatformServiceWhatsAppOrderMessage } from '@/utils/platformServiceWhatsAppOrder';

type PickerKey =
  | 'niveau'
  | 'annee'
  | 'filiere'
  | 'ville'
  | 'spec1'
  | 'spec2'
  | 'spec3'
  | null;

type FormState = {
  nom_prenom: string;
  telephone: string;
  email: string;
  tuteur_eleve: 'tuteur' | 'eleve';
  niveau_etude: string;
  annee_bac: string;
  filiere_bac: string;
  type_bac: 'normal' | 'mission';
  type_ecole: 'Public' | 'Privé' | '';
  ville: string;
  specialite1: string;
  specialite2: string;
  specialite3: string;
  besoin_orientation: boolean;
  besoin_test: boolean;
  besoin_notification: boolean;
  besoin_inscription: boolean;
};

const OFFICE_655 = '0655690632';

function optLabel(
  opts: { value: string; label: string; labelAr?: string }[],
  value: string,
  ar: boolean,
): string {
  const o = opts.find((x) => x.value === value);
  if (!o) return value || '';
  return ar && o.labelAr ? o.labelAr : o.label;
}

export default function BoutiqueServiceOrderScreen() {
  const insets = useSafeAreaInsets();
  const { t, isRTL, locale } = useLocale();
  const ar = locale === 'ar';
  const bacLocale = ar ? 'ar' : 'fr';
  const anneesBacOptions = useMemo(() => anneesBacOptionsForLocale(bacLocale), [bacLocale]);
  const { user, getValidAccessToken } = useAuth();
  const params = useLocalSearchParams<{
    serviceName?: string;
    serviceSlug?: string;
    priceLabel?: string;
    intent?: string;
    servicesJson?: string;
  }>();

  const serviceName = String(params.serviceName ?? '').trim() || (ar ? 'خدمة' : 'Service');
  const serviceSlug = String(params.serviceSlug ?? '').trim();
  const priceLabel = String(params.priceLabel ?? '').trim();
  const intent = params.intent === 'upgrade' ? 'upgrade' : 'order';

  const [step, setStep] = useState<'form' | 'thanks'>('form');
  const [loadingProfile, setLoadingProfile] = useState(true);
  const [submitting, setSubmitting] = useState(false);
  const [formAlert, setFormAlert] = useState<string | null>(null);
  const [picker, setPicker] = useState<PickerKey>(null);
  const [cityItems, setCityItems] = useState<SearchablePickItem[]>([]);
  const [assignedAgent, setAssignedAgent] = useState<MobileAssignedAgent | null>(null);
  const [waDigits, setWaDigits] = useState(ETAWJIHI_SUPPORT_WHATSAPP_WA_DIGITS);

  const [form, setForm] = useState<FormState>({
    nom_prenom: '',
    telephone: user?.phone ?? '',
    email: '',
    tuteur_eleve: 'eleve',
    niveau_etude: '',
    annee_bac: '',
    filiere_bac: '',
    type_bac: 'normal',
    type_ecole: '',
    ville: '',
    specialite1: '',
    specialite2: '',
    specialite3: '',
    besoin_orientation: true,
    besoin_test: false,
    besoin_notification: false,
    besoin_inscription: false,
  });

  useEffect(() => {
    let cancelled = false;
    void (async () => {
      setLoadingProfile(true);
      try {
        const token = await getValidAccessToken();
        const [profile, cities] = await Promise.all([
          token ? getUserProfile(token) : Promise.resolve(null),
          listCities().catch(() => []),
        ]);
        if (cancelled) return;
        setCityItems(
          cities.map((c) => ({
            id: String(c.id),
            value: c.titre,
            label: c.titre,
            searchText: c.titre,
          })),
        );
        if (profile) {
          const nomPrenom = [profile.prenom, profile.nom].filter(Boolean).join(' ').trim();
          const typeBac = profile.bacType === 'mission' ? 'mission' : 'normal';
          const specs = [profile.specialite1, profile.specialite2, profile.specialite3].filter(
            (s): s is string => Boolean(s && String(s).trim()),
          );
          const lyceeRaw = (profile.typeLycee || '').trim().toLowerCase();
          const typeEcoleFromProfile: 'Public' | 'Privé' | '' =
            lyceeRaw === 'public' || lyceeRaw === 'publique'
              ? 'Public'
              : lyceeRaw === 'prive' || lyceeRaw === 'privé' || lyceeRaw === 'privee' || lyceeRaw === 'privée'
                ? 'Privé'
                : '';
          setForm((prev) => ({
            ...prev,
            nom_prenom: nomPrenom || prev.nom_prenom,
            telephone: (profile.telephone || user?.phone || prev.telephone).trim(),
            email: (profile.email || '').trim(),
            tuteur_eleve: profile.userType === 'tutor' ? 'tuteur' : 'eleve',
            niveau_etude: profile.niveau || prev.niveau_etude,
            annee_bac: profile.bacAnnee || prev.annee_bac,
            filiere_bac: profile.filiere || prev.filiere_bac,
            type_bac: typeBac,
            type_ecole: typeEcoleFromProfile || prev.type_ecole,
            ville: profile.ville?.titre || prev.ville,
            specialite1: specs[0] || '',
            specialite2: specs[1] || '',
            specialite3: specs[2] || '',
          }));
        } else if (user) {
          setForm((prev) => ({
            ...prev,
            nom_prenom:
              [user.firstName, user.lastName].filter(Boolean).join(' ').trim() || prev.nom_prenom,
            telephone: (user.phone || prev.telephone).trim(),
          }));
        }
      } finally {
        if (!cancelled) setLoadingProfile(false);
      }
    })();
    return () => {
      cancelled = true;
    };
  }, [getValidAccessToken, user]);

  const patch = useCallback((partial: Partial<FormState>) => {
    setForm((prev) => ({ ...prev, ...partial }));
    setFormAlert(null);
  }, []);

  const thankYouMessage = useMemo(() => {
    return buildPlatformServiceWhatsAppOrderMessage(
      {
        name: serviceName,
        slug: serviceSlug || null,
        priceLabel: priceLabel || null,
        intent,
      },
      ar ? 'ar' : 'fr',
    );
  }, [serviceName, serviceSlug, priceLabel, intent, ar]);

  const agentPrenom = assignedAgent?.prenom?.trim() || null;
  const agentWa = (assignedAgent?.numeroWhatsapp || assignedAgent?.tel || '').trim();
  const phoneNumbers = useMemo(() => {
    const office = formatMoroccoPhoneDisplay(OFFICE_655);
    if (!agentWa) return [office];
    const agentNational = formatMoroccoPhoneDisplay(agentWa);
    const key = (p: string) => p.replace(/\D/g, '');
    if (key(agentNational) === key(office)) return [agentNational];
    return [agentNational, office];
  }, [agentWa]);

  const whatsappLabel = agentPrenom
    ? ar
      ? `تواصل مع ${agentPrenom} عبر WhatsApp`
      : `Contacter ${agentPrenom} sur WhatsApp`
    : ar
      ? 'تواصل معنا عبر WhatsApp'
      : 'Nous contacter sur WhatsApp';

  const openMandatoryWhatsApp = useCallback(() => {
    const digits =
      (assignedAgent?.whatsappWaDigits || '').trim() ||
      phoneToWhatsAppWaDigits(agentWa) ||
      waDigits ||
      ETAWJIHI_SUPPORT_WHATSAPP_WA_DIGITS;
    void openWhatsAppChat({
      message: thankYouMessage,
      phoneWaDigits: digits,
    });
  }, [assignedAgent, agentWa, waDigits, thankYouMessage]);

  const validate = (): string | null => {
    if (!form.nom_prenom.trim()) return ar ? 'الاسم الكامل مطلوب' : 'Le nom complet est requis';
    if (!form.telephone.trim()) return ar ? 'رقم الهاتف مطلوب' : 'Le téléphone est requis';
    if (!form.niveau_etude.trim()) return ar ? 'المستوى مطلوب' : 'Le niveau d’études est requis';
    if (!form.annee_bac.trim()) return ar ? 'سنة البكالوريا مطلوبة' : 'L’année du bac est requise';
    if (form.type_bac === 'mission') {
      if (!form.specialite1.trim()) {
        return ar ? 'اختر تخصصًا واحدًا على الأقل' : 'Choisissez au moins une spécialité mission';
      }
    } else if (!form.filiere_bac.trim()) {
      return ar ? 'الشعبة مطلوبة' : 'La filière bac est requise';
    }
    return null;
  };

  const onSubmit = async () => {
    const err = validate();
    if (err) {
      setFormAlert(err);
      return;
    }
    const token = await getValidAccessToken();
    if (!token) {
      Alert.alert(ar ? 'اتصال مطلوب' : 'Connexion requise', ar ? 'سجّل الدخول للمتابعة.' : 'Connectez-vous pour continuer.');
      return;
    }
    setSubmitting(true);
    setFormAlert(null);
    try {
      const specialites = [form.specialite1, form.specialite2, form.specialite3]
        .map((s) => s.trim())
        .filter(Boolean);
      const res = await submitMobileServiceOrder(token, {
        nom_prenom: form.nom_prenom.trim(),
        telephone: form.telephone.trim(),
        email: form.email.trim() || undefined,
        tuteur_eleve: form.tuteur_eleve,
        niveau_etude: form.niveau_etude.trim(),
        annee_bac: form.annee_bac.trim(),
        filiere_bac: form.type_bac === 'normal' ? form.filiere_bac.trim() : undefined,
        type_bac: form.type_bac,
        specialites_mission: form.type_bac === 'mission' ? specialites.join(', ') : undefined,
        type_ecole: form.type_ecole || undefined,
        ville: form.ville.trim() || undefined,
        besoin_orientation: form.besoin_orientation,
        besoin_test: form.besoin_test,
        besoin_notification: form.besoin_notification,
        besoin_inscription: form.besoin_inscription,
        service_name: serviceName,
        service_slug: serviceSlug || undefined,
        service_price_label: priceLabel || undefined,
        intent,
      });
      if (!res.success) {
        setFormAlert(res.message || (ar ? 'تعذر الإرسال' : 'Échec de l’envoi'));
        return;
      }
      setAssignedAgent(res.assignedAgent ?? null);
      if (res.whatsappWaDigits) setWaDigits(res.whatsappWaDigits);
      else if (res.assignedAgent?.numeroWhatsapp) {
        setWaDigits(phoneToWhatsAppWaDigits(res.assignedAgent.numeroWhatsapp) || ETAWJIHI_SUPPORT_WHATSAPP_WA_DIGITS);
      }
      setStep('thanks');
    } catch (e) {
      const msg = e instanceof Error ? e.message : ar ? 'خطأ غير متوقع' : 'Erreur inattendue';
      setFormAlert(msg);
    } finally {
      setSubmitting(false);
    }
  };

  const pickSheetItems = useMemo((): SearchablePickItem[] => {
    if (picker === 'niveau') {
      return NIVEAU_ETUDE_OPTIONS.filter((o) => o.value).map((o) => ({
        id: o.value,
        value: o.value,
        label: ar && o.labelAr ? o.labelAr : o.label,
      }));
    }
    if (picker === 'annee') {
      return anneesBacOptions
        .filter((o) => o.value)
        .map((o) => ({
          id: o.value,
          value: o.value,
          label: ar && o.labelAr ? o.labelAr : o.label,
        }));
    }
    if (picker === 'filiere') {
      return FILIERE_BAC_OPTIONS.filter((o) => o.value).map((o) => ({
        id: o.value,
        value: o.value,
        label: ar && o.labelAr ? o.labelAr : o.label,
      }));
    }
    if (picker === 'ville') return cityItems;
    if (picker === 'spec1' || picker === 'spec2' || picker === 'spec3') {
      return SPECIALITES_MISSION.map((s) => ({
        id: s,
        value: s,
        label: SPECIALITES_MISSION_LABELS[s] || s,
      }));
    }
    return [];
  }, [picker, ar, cityItems, anneesBacOptions]);

  const pickTitle = useMemo(() => {
    if (picker === 'niveau') return ar ? 'المستوى الدراسي' : 'Niveau d’études';
    if (picker === 'annee') return ar ? 'سنة البكالوريا' : 'Année du bac';
    if (picker === 'filiere') return ar ? 'الشعبة' : 'Filière bac';
    if (picker === 'ville') return ar ? 'المدينة' : 'Ville';
    if (picker?.startsWith('spec')) return ar ? 'التخصص' : 'Spécialité';
    return '';
  }, [picker, ar]);

  const onPick = (value: string) => {
    if (picker === 'niveau') patch({ niveau_etude: value });
    else if (picker === 'annee') patch({ annee_bac: value });
    else if (picker === 'filiere') patch({ filiere_bac: value });
    else if (picker === 'ville') patch({ ville: value });
    else if (picker === 'spec1') patch({ specialite1: value });
    else if (picker === 'spec2') patch({ specialite2: value });
    else if (picker === 'spec3') patch({ specialite3: value });
    setPicker(null);
  };

  if (step === 'thanks') {
    return (
      <View style={styles.root}>
        <StatusBar style="light" />
        <View style={styles.thanksHero}>
          <View style={styles.thanksHeroGlow} />
          <SafeAreaView edges={['top']} style={styles.topBarTransparent}>
            <Pressable onPress={() => router.back()} hitSlop={8} style={styles.navBtnOnPrimary}>
              <FontAwesome name={isRTL ? 'chevron-right' : 'chevron-left'} size={16} color={brand.white} />
            </Pressable>
            <Text style={[styles.topTitleOnPrimary, isRTL && styles.txtRtl]} numberOfLines={1}>
              {ar ? 'تم الاستلام' : 'Demande reçue'}
            </Text>
            <View style={{ width: 36 }} />
          </SafeAreaView>
          <View style={styles.thanksHeroBody}>
            <View style={styles.checkCircle}>
              <FontAwesome name="check" size={30} color={brand.white} />
            </View>
            <Text style={[styles.thanksH1OnPrimary, isRTL && styles.txtRtl]}>
              {ar ? 'شكرًا لطلبك' : 'Merci pour votre demande'}
            </Text>
            <Text style={[styles.thanksLeadOnPrimary, isRTL && styles.txtRtl]}>
              {agentPrenom ? (
                ar ? (
                  <>سيتصل بك {agentPrenom} خلال 48 ساعة.</>
                ) : (
                  <>
                    <Text style={styles.boldOnPrimary}>{agentPrenom}</Text> vous contactera dans les{' '}
                    <Text style={styles.boldOnPrimary}>48 heures</Text>.
                  </>
                )
              ) : ar ? (
                'سيتصل بك مستشار خلال 48 ساعة.'
              ) : (
                <>
                  Un conseiller vous contactera dans les <Text style={styles.boldOnPrimary}>48 heures</Text>.
                </>
              )}
            </Text>
          </View>
        </View>

        <ScrollView
          contentContainerStyle={[styles.thanksPad, { paddingBottom: 120 + insets.bottom }]}
          showsVerticalScrollIndicator={false}
        >
          <View style={styles.stepCard}>
            <View style={[styles.stepHead, isRTL && styles.rowRtl]}>
              <View style={styles.stepNum}>
                <Text style={styles.stepNumTxt}>1</Text>
              </View>
              <View style={{ flex: 1 }}>
                <Text style={[styles.stepBadge, isRTL && styles.txtRtl]}>
                  {ar ? 'تم استلام الطلب' : 'Demande enregistrée'}
                </Text>
                <Text style={[styles.stepSub, isRTL && styles.txtRtl]}>
                  {ar ? 'ملفك محفوظ لدى الفريق' : 'Votre dossier est bien transmis à l’équipe'}
                </Text>
              </View>
            </View>
            {agentPrenom ? (
              <View style={[styles.agentPill, isRTL && styles.rowRtl]}>
                <View style={styles.agentAvatar}>
                  <Text style={styles.agentAvatarTxt}>{agentPrenom.slice(0, 1).toUpperCase()}</Text>
                </View>
                <Text style={[styles.stepBody, isRTL && styles.txtRtl]}>
                  {ar ? `المستشار : ${agentPrenom}` : `Conseiller : ${agentPrenom}`}
                </Text>
              </View>
            ) : null}
            <Text style={[styles.stepLabel, isRTL && styles.txtRtl]}>
              {ar ? 'يمكنك أيضًا الاتصال بنا' : 'Vous pouvez aussi nous appeler'}
            </Text>
            {phoneNumbers.map((num) => (
              <Pressable
                key={num}
                onPress={() => void Linking.openURL(`tel:${num.replace(/\s/g, '')}`)}
                style={[styles.phoneRow, isRTL && styles.rowRtl]}
              >
                <FontAwesome name="phone" size={14} color={brand.primary} />
                <Text style={[styles.phoneLine, isRTL && styles.txtRtl]}>{num}</Text>
              </Pressable>
            ))}
          </View>

          <View style={styles.waCard}>
            <View style={[styles.stepHead, isRTL && styles.rowRtl]}>
              <View style={[styles.stepNum, styles.stepNumWa]}>
                <Text style={styles.stepNumTxt}>2</Text>
              </View>
              <View style={{ flex: 1 }}>
                <Text style={[styles.waStepBadge, isRTL && styles.txtRtl]}>
                  {ar ? 'WhatsApp (إلزامي)' : 'WhatsApp (obligatoire)'}
                </Text>
                <Text style={[styles.waTitle, isRTL && styles.txtRtl]}>
                  {ar
                    ? 'أرسل رسالة لإتمام طلبك'
                    : 'Envoyez un message pour finaliser'}
                </Text>
              </View>
            </View>
            <Text style={[styles.waHint, isRTL && styles.txtRtl]}>
              {ar
                ? 'بدون هذه الرسالة، لن يتمكن مستشارك من مرافقتك بسرعة.'
                : 'Sans ce message, votre conseiller ne pourra pas vous accompagner rapidement.'}
            </Text>
            <Pressable
              onPress={openMandatoryWhatsApp}
              style={({ pressed }) => [styles.waBtn, pressed && { opacity: 0.92, transform: [{ scale: 0.99 }] }]}
            >
              <View style={styles.waBtnIcon}>
                <FontAwesome name="whatsapp" size={24} color={brand.white} />
              </View>
              <View style={{ flex: 1 }}>
                <Text style={[styles.waBtnTitle, isRTL && styles.txtRtl]}>{whatsappLabel}</Text>
                <Text style={[styles.waBtnSub, isRTL && styles.txtRtl]}>
                  {ar ? 'خطوة إلزامية — اضغط هنا' : 'Étape obligatoire — tapez ici'}
                </Text>
              </View>
              <FontAwesome name={isRTL ? 'chevron-left' : 'chevron-right'} size={14} color="rgba(255,255,255,0.85)" />
            </Pressable>
          </View>
        </ScrollView>

        <SafeAreaView edges={['bottom']} style={styles.waFixed}>
          <Pressable onPress={openMandatoryWhatsApp} style={styles.waFixedBtn}>
            <FontAwesome name="whatsapp" size={20} color={brand.white} />
            <View style={{ flex: 1 }}>
              <Text style={styles.waFixedTitle} numberOfLines={1}>
                {whatsappLabel}
              </Text>
              <Text style={styles.waFixedSub}>
                {ar ? 'الخطوة 2 إلزامية' : 'Étape 2 obligatoire — envoyer un message'}
              </Text>
            </View>
          </Pressable>
        </SafeAreaView>
      </View>
    );
  }

  return (
    <View style={styles.root}>
      <StatusBar style="dark" />
      <SafeAreaView edges={['top']} style={styles.topBar}>
        <Pressable onPress={() => router.back()} hitSlop={8} style={styles.navBtn}>
          <FontAwesome name={isRTL ? 'chevron-right' : 'chevron-left'} size={16} color={brand.text} />
        </Pressable>
        <Text style={[styles.topTitle, isRTL && styles.txtRtl]} numberOfLines={1}>
          {intent === 'upgrade'
            ? ar
              ? 'طلب ترقية'
              : 'Demande d’upgrade'
            : ar
              ? 'طلب خدمة'
              : 'Commander un service'}
        </Text>
        <View style={{ width: 36 }} />
      </SafeAreaView>

      <KeyboardAvoidingView
        style={{ flex: 1 }}
        behavior={Platform.OS === 'ios' ? 'padding' : undefined}
        keyboardVerticalOffset={8}
      >
        {loadingProfile ? (
          <View style={styles.loadingBox}>
            <ActivityIndicator color={brand.primary} />
          </View>
        ) : (
          <ScrollView
            keyboardShouldPersistTaps="handled"
            showsVerticalScrollIndicator={false}
            contentContainerStyle={[styles.formPad, { paddingBottom: 110 + insets.bottom }]}
          >
            <View style={styles.serviceBanner}>
              <View style={styles.serviceBannerGlow} />
              <Text style={[styles.serviceBannerLbl, isRTL && styles.txtRtl]}>
                {ar ? 'الخدمة المختارة' : 'Service sélectionné'}
              </Text>
              <Text style={[styles.serviceBannerName, isRTL && styles.txtRtl]}>{serviceName}</Text>
              {priceLabel ? (
                <View style={styles.priceChip}>
                  <Text style={styles.priceChipTxt}>{priceLabel}</Text>
                </View>
              ) : null}
            </View>

            <FormSection
              title={ar ? 'هويتك' : 'Votre identité'}
              subtitle={ar ? 'للتواصل معك بسرعة' : 'Pour vous recontacter rapidement'}
              rtl={isRTL}
            >
              <FieldLabel fr="Nom et prénom" ar="الاسم الكامل" required rtl={isRTL} />
              <TextInput
                value={form.nom_prenom}
                onChangeText={(v) => patch({ nom_prenom: v })}
                style={[styles.input, isRTL && styles.inputRtl]}
                placeholder={ar ? 'مثال: أحمد بنعلي' : 'Ex. Aymen Ouallaf'}
                placeholderTextColor={brand.textMuted}
              />

              <FieldLabel fr="Téléphone" ar="الهاتف" required rtl={isRTL} />
              <TextInput
                value={form.telephone}
                onChangeText={(v) => patch({ telephone: v })}
                keyboardType="phone-pad"
                style={[styles.input, isRTL && styles.inputRtl]}
                placeholder="06…"
                placeholderTextColor={brand.textMuted}
              />

              <FieldLabel fr="Email (optionnel)" ar="البريد (اختياري)" rtl={isRTL} />
              <TextInput
                value={form.email}
                onChangeText={(v) => patch({ email: v })}
                keyboardType="email-address"
                autoCapitalize="none"
                style={[styles.input, isRTL && styles.inputRtl]}
                placeholder="email@exemple.com"
                placeholderTextColor={brand.textMuted}
              />

              <FieldLabel fr="Vous êtes" ar="أنت" required rtl={isRTL} />
              <View style={styles.rowChoices}>
                {(
                  [
                    { v: 'eleve' as const, fr: 'Élève / Étudiant', ar: 'تلميذ / طالب', icon: 'graduation-cap' as const },
                    { v: 'tuteur' as const, fr: 'Tuteur / Parent', ar: 'ولي أمر', icon: 'users' as const },
                  ] as const
                ).map((c) => {
                  const on = form.tuteur_eleve === c.v;
                  return (
                    <Pressable
                      key={c.v}
                      onPress={() => patch({ tuteur_eleve: c.v })}
                      style={[styles.choice, on && styles.choiceOn]}
                    >
                      <FontAwesome name={c.icon} size={13} color={on ? brand.primary : brand.textMuted} />
                      <Text style={[styles.choiceTxt, on && styles.choiceTxtOn, isRTL && styles.txtRtl]}>
                        {ar ? c.ar : c.fr}
                      </Text>
                    </Pressable>
                  );
                })}
              </View>
            </FormSection>

            <FormSection
              title={ar ? 'مسارك الدراسي' : 'Parcours scolaire'}
              subtitle={ar ? 'المستوى، البكالوريا والمدينة' : 'Niveau, bac et ville'}
              rtl={isRTL}
            >
              <FieldLabel fr="Niveau d’études" ar="المستوى الدراسي" required rtl={isRTL} />
              <PickRow
                rtl={isRTL}
                placeholder={ar ? 'اختر…' : 'Choisir…'}
                value={
                  form.niveau_etude ? optLabel(NIVEAU_ETUDE_OPTIONS, form.niveau_etude, ar) : ''
                }
                onPress={() => setPicker('niveau')}
              />

              <FieldLabel fr="Année du bac" ar="سنة البكالوريا" required rtl={isRTL} />
              <PickRow
                rtl={isRTL}
                placeholder={ar ? 'اختر…' : 'Choisir…'}
                value={form.annee_bac ? formatBacAnneePickerLabel(form.annee_bac, bacLocale) : ''}
                onPress={() => setPicker('annee')}
              />

              <FieldLabel fr="Type de bac" ar="نوع البكالوريا" required rtl={isRTL} />
              <View style={styles.rowChoices}>
                {BAC_TYPES.map((bt) => {
                  const on = form.type_bac === bt.value;
                  return (
                    <Pressable
                      key={bt.value}
                      onPress={() =>
                        patch({
                          type_bac: bt.value,
                          filiere_bac: bt.value === 'normal' ? form.filiere_bac : '',
                          specialite1: bt.value === 'mission' ? form.specialite1 : '',
                          specialite2: bt.value === 'mission' ? form.specialite2 : '',
                          specialite3: bt.value === 'mission' ? form.specialite3 : '',
                        })
                      }
                      style={[styles.choice, on && styles.choiceOn]}
                    >
                      <Text style={[styles.choiceTxt, on && styles.choiceTxtOn, isRTL && styles.txtRtl]}>
                        {ar && bt.labelAr ? bt.labelAr : bt.label}
                      </Text>
                    </Pressable>
                  );
                })}
              </View>

              {form.type_bac === 'normal' ? (
                <>
                  <FieldLabel fr="Filière bac" ar="الشعبة" required rtl={isRTL} />
                  <PickRow
                    rtl={isRTL}
                    placeholder={ar ? 'اختر…' : 'Choisir…'}
                    value={
                      form.filiere_bac ? optLabel(FILIERE_BAC_OPTIONS, form.filiere_bac, ar) : ''
                    }
                    onPress={() => setPicker('filiere')}
                  />
                </>
              ) : (
                ([1, 2, 3] as const).map((n) => {
                  const key = `specialite${n}` as 'specialite1' | 'specialite2' | 'specialite3';
                  const pickerKey = `spec${n}` as 'spec1' | 'spec2' | 'spec3';
                  const val = form[key];
                  return (
                    <View key={n}>
                      <FieldLabel
                        fr={`Spécialité ${n}${n === 1 ? '' : ''}`}
                        ar={`تخصص ${n}`}
                        required={n === 1}
                        rtl={isRTL}
                      />
                      <PickRow
                        rtl={isRTL}
                        placeholder={ar ? 'اختر…' : 'Choisir…'}
                        value={val ? SPECIALITES_MISSION_LABELS[val] || val : ''}
                        onPress={() => setPicker(pickerKey)}
                      />
                    </View>
                  );
                })
              )}

              <FieldLabel fr="Ville" ar="المدينة" rtl={isRTL} />
              <PickRow
                rtl={isRTL}
                placeholder={ar ? 'اختر…' : 'Choisir…'}
                value={form.ville}
                onPress={() => setPicker('ville')}
              />

              <FieldLabel
                fr="Type d’école où vous étudiez"
                ar="نوع المدرسة التي تدرس فيها"
                rtl={isRTL}
              />
              <Text style={[styles.fieldHint, isRTL && styles.txtRtl]}>
                {ar ? 'عمومي أو خصوصي' : 'Public ou privé'}
              </Text>
              <View style={styles.rowChoices}>
                {(
                  [
                    { v: 'Public' as const, fr: 'Public', arLbl: 'عمومي' },
                    { v: 'Privé' as const, fr: 'Privé', arLbl: 'خصوصي' },
                  ] as const
                ).map((c) => {
                  const on = form.type_ecole === c.v;
                  return (
                    <Pressable
                      key={c.v}
                      onPress={() => patch({ type_ecole: on ? '' : c.v })}
                      style={[styles.choice, on && styles.choiceOn]}
                    >
                      <Text style={[styles.choiceTxt, on && styles.choiceTxtOn, isRTL && styles.txtRtl]}>
                        {ar ? c.arLbl : c.fr}
                      </Text>
                    </Pressable>
                  );
                })}
              </View>
            </FormSection>

            <FormSection
              title={ar ? 'احتياجاتك' : 'Vos besoins'}
              subtitle={ar ? 'اختر ما يهمك' : 'Cochez ce qui vous intéresse'}
              rtl={isRTL}
            >
              {(
                [
                  { k: 'besoin_orientation' as const, fr: "Séances d'orientation", arLbl: 'جلسات التوجيه' },
                  { k: 'besoin_test' as const, fr: "Test d'orientation", arLbl: 'اختبار التوجيه' },
                  { k: 'besoin_notification' as const, fr: 'Notifications inscriptions', arLbl: 'إشعارات التسجيل' },
                  { k: 'besoin_inscription' as const, fr: 'Service inscription écoles', arLbl: 'خدمة التسجيل' },
                ] as const
              ).map((b) => {
                const on = form[b.k];
                return (
                  <Pressable
                    key={b.k}
                    onPress={() => patch({ [b.k]: !on })}
                    style={[styles.checkRow, on && styles.checkRowOn, isRTL && styles.rowRtl]}
                  >
                    <View style={[styles.checkBox, on && styles.checkBoxOn]}>
                      {on ? <FontAwesome name="check" size={11} color={brand.white} /> : null}
                    </View>
                    <Text style={[styles.checkTxt, isRTL && styles.txtRtl]}>
                      {ar ? b.arLbl : b.fr}
                    </Text>
                  </Pressable>
                );
              })}
            </FormSection>

            {formAlert ? (
              <View style={styles.alertBox}>
                <FontAwesome name="exclamation-circle" size={16} color={brand.error} />
                <Text style={[styles.alertTxt, isRTL && styles.txtRtl]}>{formAlert}</Text>
              </View>
            ) : null}
          </ScrollView>
        )}

        <SafeAreaView edges={['bottom']} style={styles.footer}>
          <Pressable
            onPress={() => void onSubmit()}
            disabled={submitting || loadingProfile}
            style={({ pressed }) => [
              styles.submitBtn,
              (submitting || loadingProfile) && styles.submitDisabled,
              pressed && !submitting && { opacity: 0.92 },
            ]}
          >
            {submitting ? (
              <ActivityIndicator color={brand.white} />
            ) : (
              <>
                <Text style={[styles.submitTxt, isRTL && styles.txtRtl]}>
                  {ar ? 'إرسال الطلب' : 'Envoyer ma demande'}
                </Text>
                <FontAwesome
                  name={isRTL ? 'arrow-left' : 'arrow-right'}
                  size={14}
                  color={brand.white}
                />
              </>
            )}
          </Pressable>
        </SafeAreaView>
      </KeyboardAvoidingView>

      <SearchablePickSheet
        visible={picker !== null}
        title={pickTitle}
        items={pickSheetItems}
        selectedValue={
          picker === 'niveau'
            ? form.niveau_etude
            : picker === 'annee'
              ? form.annee_bac
              : picker === 'filiere'
                ? form.filiere_bac
                : picker === 'ville'
                  ? form.ville
                  : picker === 'spec1'
                    ? form.specialite1
                    : picker === 'spec2'
                      ? form.specialite2
                      : picker === 'spec3'
                        ? form.specialite3
                        : ''
        }
        onPick={onPick}
        onClose={() => setPicker(null)}
        searchPlaceholder={ar ? 'بحث…' : 'Rechercher…'}
        emptyLabel={ar ? 'لا نتائج' : 'Aucun résultat'}
        allLabel={ar ? 'الكل' : 'Tous'}
        rtl={isRTL}
      />
    </View>
  );
}

function FormSection({
  title,
  subtitle,
  rtl,
  children,
}: {
  title: string;
  subtitle?: string;
  rtl: boolean;
  children: ReactNode;
}) {
  return (
    <View style={styles.sectionCard}>
      <Text style={[styles.sectionTitle, rtl && styles.txtRtl]}>{title}</Text>
      {subtitle ? (
        <Text style={[styles.sectionSub, rtl && styles.txtRtl]}>{subtitle}</Text>
      ) : null}
      {children}
    </View>
  );
}

function FieldLabel({
  fr,
  ar,
  required,
  rtl,
}: {
  fr: string;
  ar: string;
  required?: boolean;
  rtl: boolean;
}) {
  return (
    <View style={[styles.fieldLabelRow, rtl && { flexDirection: 'row-reverse' }]}>
      <Text style={[styles.fieldLabel, rtl && styles.txtRtl]}>
        {rtl ? ar : fr}
        {required ? <Text style={{ color: brand.primary }}> *</Text> : null}
      </Text>
      {!rtl ? <Text style={styles.fieldLabelAr}>{ar}</Text> : null}
    </View>
  );
}

function PickRow({
  value,
  placeholder,
  onPress,
  rtl,
}: {
  value: string;
  placeholder: string;
  onPress: () => void;
  rtl: boolean;
}) {
  return (
    <Pressable
      onPress={onPress}
      style={({ pressed }) => [styles.pickField, rtl && styles.rowRtl, pressed && { opacity: 0.92 }]}
    >
      <Text
        style={[styles.pickTxt, !value && styles.pickPh, rtl && styles.txtRtl, { flex: 1 }]}
        numberOfLines={2}
      >
        {value || placeholder}
      </Text>
      <FontAwesome name={rtl ? 'chevron-left' : 'chevron-right'} size={12} color={brand.textMuted} />
    </Pressable>
  );
}

const WA_GREEN = '#25D366';
const WA_DARK = '#128C7E';

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: '#F3F5FA' },
  topBar: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: spacing.md,
    paddingBottom: spacing.sm,
    backgroundColor: brand.white,
    borderBottomWidth: StyleSheet.hairlineWidth,
    borderBottomColor: brand.border,
    gap: spacing.sm,
  },
  topBarTransparent: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: spacing.md,
    paddingBottom: spacing.sm,
    gap: spacing.sm,
  },
  navBtn: {
    width: 36,
    height: 36,
    borderRadius: 18,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: brand.backgroundSoft,
  },
  navBtnOnPrimary: {
    width: 36,
    height: 36,
    borderRadius: 18,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: 'rgba(255,255,255,0.16)',
  },
  topTitle: {
    flex: 1,
    textAlign: 'center',
    fontSize: 16,
    fontWeight: '700',
    color: brand.text,
  },
  topTitleOnPrimary: {
    flex: 1,
    textAlign: 'center',
    fontSize: 15,
    fontWeight: '700',
    color: 'rgba(255,255,255,0.92)',
  },
  rowRtl: { flexDirection: 'row-reverse' },
  txtRtl: { textAlign: 'right', writingDirection: 'rtl' },
  loadingBox: { flex: 1, alignItems: 'center', justifyContent: 'center' },
  formPad: { padding: spacing.lg, gap: spacing.md },
  serviceBanner: {
    backgroundColor: brand.primary,
    borderRadius: radius.xl,
    padding: spacing.xl,
    overflow: 'hidden',
  },
  serviceBannerGlow: {
    position: 'absolute',
    width: 180,
    height: 180,
    borderRadius: 90,
    backgroundColor: 'rgba(255,255,255,0.08)',
    top: -60,
    right: -40,
  },
  serviceBannerLbl: {
    color: 'rgba(255,255,255,0.72)',
    fontSize: 11,
    fontWeight: '700',
    letterSpacing: 0.8,
    textTransform: 'uppercase',
  },
  serviceBannerName: { color: brand.white, fontSize: 22, fontWeight: '800', marginTop: 8, lineHeight: 28 },
  priceChip: {
    alignSelf: 'flex-start',
    marginTop: 12,
    backgroundColor: 'rgba(255,255,255,0.16)',
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: radius.full,
  },
  priceChipTxt: { color: brand.white, fontSize: 13, fontWeight: '700' },
  sectionCard: {
    backgroundColor: brand.white,
    borderRadius: radius.xl,
    padding: spacing.lg,
    borderWidth: 1,
    borderColor: 'rgba(226,232,240,0.9)',
    shadowColor: '#0F172A',
    shadowOpacity: 0.04,
    shadowRadius: 10,
    shadowOffset: { width: 0, height: 4 },
    elevation: 1,
  },
  sectionTitle: {
    fontSize: 16,
    fontWeight: '800',
    color: brand.text,
    marginBottom: 2,
  },
  sectionSub: {
    fontSize: 12,
    color: brand.textMuted,
    marginBottom: spacing.sm,
  },
  fieldLabelRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'baseline',
    marginTop: spacing.md,
    marginBottom: 6,
    gap: 8,
  },
  fieldLabel: { fontSize: 13, fontWeight: '700', color: brand.text, flex: 1 },
  fieldLabelAr: { fontSize: 11, color: brand.textMuted, fontWeight: '500' },
  fieldHint: {
    fontSize: 12,
    color: brand.textMuted,
    marginBottom: 8,
    marginTop: -2,
  },
  input: {
    backgroundColor: '#F8FAFC',
    borderWidth: 1,
    borderColor: brand.border,
    borderRadius: radius.md,
    paddingHorizontal: 14,
    paddingVertical: Platform.OS === 'ios' ? 13 : 11,
    fontSize: 15,
    color: brand.text,
  },
  inputRtl: { textAlign: 'right' },
  pickField: {
    backgroundColor: '#F8FAFC',
    borderWidth: 1,
    borderColor: brand.border,
    borderRadius: radius.md,
    paddingHorizontal: 14,
    paddingVertical: 14,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
  },
  pickTxt: { fontSize: 15, color: brand.text },
  pickPh: { color: brand.textMuted },
  rowChoices: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  choice: {
    borderWidth: 1.5,
    borderColor: brand.border,
    borderRadius: radius.md,
    paddingHorizontal: 14,
    paddingVertical: 11,
    backgroundColor: '#F8FAFC',
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  choiceOn: { borderColor: brand.primary, backgroundColor: brand.chatSurface },
  choiceTxt: { fontSize: 13, fontWeight: '600', color: brand.textSecondary },
  choiceTxtOn: { color: brand.primary },
  checkRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    backgroundColor: '#F8FAFC',
    borderRadius: radius.md,
    borderWidth: 1,
    borderColor: brand.border,
    padding: 13,
    marginTop: 8,
  },
  checkRowOn: { borderColor: brand.primary, backgroundColor: brand.chatSurface },
  checkBox: {
    width: 22,
    height: 22,
    borderRadius: 6,
    borderWidth: 1.5,
    borderColor: brand.border,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: brand.white,
  },
  checkBoxOn: {
    borderColor: brand.primary,
    backgroundColor: brand.primary,
  },
  checkTxt: { flex: 1, fontSize: 14, color: brand.text, fontWeight: '500' },
  alertBox: {
    marginTop: spacing.sm,
    backgroundColor: '#FEF2F2',
    borderRadius: radius.md,
    padding: 12,
    borderWidth: 1,
    borderColor: '#FECACA',
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  alertTxt: { color: brand.error, fontSize: 14, fontWeight: '600', flex: 1 },
  footer: {
    borderTopWidth: StyleSheet.hairlineWidth,
    borderTopColor: brand.border,
    backgroundColor: brand.white,
    paddingHorizontal: spacing.lg,
    paddingTop: spacing.sm,
  },
  submitBtn: {
    backgroundColor: brand.primary,
    borderRadius: radius.lg,
    paddingVertical: 15,
    alignItems: 'center',
    justifyContent: 'center',
    flexDirection: 'row',
    gap: 10,
  },
  submitDisabled: { opacity: 0.55 },
  submitTxt: { color: brand.white, fontSize: 16, fontWeight: '800' },
  thanksHero: {
    backgroundColor: brand.primary,
    paddingBottom: spacing.xxl,
    overflow: 'hidden',
  },
  thanksHeroGlow: {
    position: 'absolute',
    width: 220,
    height: 220,
    borderRadius: 110,
    backgroundColor: 'rgba(255,255,255,0.08)',
    top: -70,
    right: -50,
  },
  thanksHeroBody: {
    alignItems: 'center',
    paddingHorizontal: spacing.xl,
    paddingTop: spacing.md,
  },
  thanksPad: { padding: spacing.lg, gap: spacing.md, marginTop: -12 },
  checkCircle: {
    width: 76,
    height: 76,
    borderRadius: 38,
    backgroundColor: 'rgba(255,255,255,0.18)',
    borderWidth: 2,
    borderColor: 'rgba(255,255,255,0.35)',
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: spacing.md,
  },
  thanksH1OnPrimary: {
    fontSize: 26,
    fontWeight: '800',
    color: brand.white,
    textAlign: 'center',
  },
  thanksLeadOnPrimary: {
    marginTop: spacing.sm,
    fontSize: 15,
    lineHeight: 23,
    color: 'rgba(255,255,255,0.86)',
    textAlign: 'center',
  },
  boldOnPrimary: { fontWeight: '800', color: brand.white },
  stepCard: {
    alignSelf: 'stretch',
    backgroundColor: brand.white,
    borderRadius: radius.xl,
    borderWidth: 1,
    borderColor: brand.border,
    padding: spacing.lg,
  },
  stepHead: { flexDirection: 'row', alignItems: 'flex-start', gap: 12, marginBottom: 10 },
  stepNum: {
    width: 28,
    height: 28,
    borderRadius: 14,
    backgroundColor: brand.primary,
    alignItems: 'center',
    justifyContent: 'center',
  },
  stepNumWa: { backgroundColor: WA_DARK },
  stepNumTxt: { color: brand.white, fontSize: 13, fontWeight: '800' },
  stepBadge: {
    fontSize: 12,
    fontWeight: '800',
    color: brand.primary,
    textTransform: 'uppercase',
    letterSpacing: 0.5,
  },
  stepSub: { marginTop: 2, fontSize: 13, color: brand.textMuted },
  stepBody: { fontSize: 15, color: brand.text, fontWeight: '600' },
  agentPill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    backgroundColor: brand.chatSurface,
    borderRadius: radius.md,
    padding: 10,
    marginBottom: 10,
  },
  agentAvatar: {
    width: 32,
    height: 32,
    borderRadius: 16,
    backgroundColor: brand.primary,
    alignItems: 'center',
    justifyContent: 'center',
  },
  agentAvatarTxt: { color: brand.white, fontWeight: '800', fontSize: 14 },
  stepLabel: {
    fontSize: 11,
    fontWeight: '700',
    color: brand.primary,
    textTransform: 'uppercase',
    letterSpacing: 0.5,
    marginTop: 4,
    marginBottom: 6,
  },
  phoneRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    paddingVertical: 8,
  },
  phoneLine: { fontSize: 17, fontWeight: '700', color: brand.text },
  waCard: {
    alignSelf: 'stretch',
    backgroundColor: '#E8FAF0',
    borderRadius: radius.xl,
    borderWidth: 1.5,
    borderColor: 'rgba(37,211,102,0.45)',
    padding: spacing.lg,
  },
  waStepBadge: {
    fontSize: 12,
    fontWeight: '800',
    color: WA_DARK,
    textTransform: 'uppercase',
    letterSpacing: 0.5,
  },
  waTitle: { marginTop: 2, fontSize: 16, fontWeight: '800', color: brand.text, lineHeight: 22 },
  waHint: { marginTop: 10, fontSize: 13, color: brand.textSecondary, lineHeight: 19 },
  waBtn: {
    marginTop: spacing.lg,
    backgroundColor: WA_GREEN,
    borderRadius: radius.lg,
    paddingVertical: 14,
    paddingHorizontal: 14,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
  },
  waBtnIcon: {
    width: 40,
    height: 40,
    borderRadius: 20,
    backgroundColor: 'rgba(255,255,255,0.2)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  waBtnTitle: { color: brand.white, fontSize: 15, fontWeight: '800' },
  waBtnSub: { color: 'rgba(255,255,255,0.9)', fontSize: 12, marginTop: 2 },
  waFixed: {
    position: 'absolute',
    left: 0,
    right: 0,
    bottom: 0,
    backgroundColor: 'rgba(255,255,255,0.97)',
    borderTopWidth: StyleSheet.hairlineWidth,
    borderTopColor: brand.border,
    paddingHorizontal: spacing.md,
    paddingTop: spacing.sm,
  },
  waFixedBtn: {
    backgroundColor: WA_GREEN,
    borderRadius: radius.lg,
    paddingVertical: 12,
    paddingHorizontal: 14,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
  },
  waFixedTitle: { color: brand.white, fontSize: 14, fontWeight: '800' },
  waFixedSub: { color: 'rgba(255,255,255,0.9)', fontSize: 11, marginTop: 1 },
});
