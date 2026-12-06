import { useState, useEffect, useRef, useCallback } from 'react';
import {
  doc,
  setDoc,
  onSnapshot,
} from 'firebase/firestore';
import {
  db,
  OperationType,
  handleFirestoreError,
  isFirestorePermissionError,
} from '../lib/firebase';
import { SiteConfig } from '../types/fitness';
import { DEFAULT_SITE_CONFIG } from '../data/initialData';
import { normalizePlan } from '../lib/planPricing';

const COLLECTION_NAME = 'site_config';
const DOC_ID = 'main';
const SAVE_DEBOUNCE_MS = 1000;

// Helper to recursively remove undefined values which are rejected by Firestore
function sanitizeForFirestore(obj: any): any {
  if (obj === null || obj === undefined) {
    return null;
  }
  if (Array.isArray(obj)) {
    return obj.map((item) => sanitizeForFirestore(item));
  }
  if (typeof obj === 'object') {
    const cleaned: Record<string, any> = {};
    for (const [key, value] of Object.entries(obj)) {
      if (value !== undefined) {
        cleaned[key] = sanitizeForFirestore(value);
      }
    }
    return cleaned;
  }
  return obj;
}

function migrateLegacyBrandText(value: any): any {
  if (typeof value === 'string') {
    if (value === 'https://wa.me/201000000000') {
      return 'https://wa.me/201284884838';
    }
    if (value.startsWith('http://') || value.startsWith('https://') || value.startsWith('data:')) {
      return value;
    }
    if (value === '+201000000000' || value === '+1234567890') {
      return '+201284884838';
    }
    if (value === '+20 100 000 0000') {
      return '+20 128 488 4838';
    }
    return value
      .replace(/ELITE\s+ONLINE\s*&\s*IN-PERSON\s+COACHING/gi, '')
      .replace(/كوتش\s*المتبولي/gi, 'Coach Maryam')
      .replace(/كوتش\s*مدبولي/gi, 'Coach Maryam')
      .replace(/المتبولي/gi, 'Coach Maryam')
      .replace(/مدبولي/gi, 'Coach Maryam')
      .replace(/Coach\s*Matboly/gi, 'Coach Maryam')
      .replace(/\bMatboly\b/gi, 'Coach Maryam')
      .replace(/coachmatboly\.com/gi, 'coachmaryam.com');
  }
  if (Array.isArray(value)) {
    return value.map(migrateLegacyBrandText);
  }
  if (value && typeof value === 'object') {
    const out: Record<string, any> = {};
    for (const [k, v] of Object.entries(value)) {
      out[k] = migrateLegacyBrandText(v);
    }
    return out;
  }
  return value;
}

// Pick only canonical SiteConfig top-level keys to keep Firestore schema strict
function pickCanonicalSiteConfig(raw: SiteConfig): SiteConfig {
  const result: SiteConfig = {
    hero: raw.hero,
    about: raw.about,
    subscription: raw.subscription,
    calculator: raw.calculator,
    plans: raw.plans,
    transformations: raw.transformations,
    choices: raw.choices,
    contact: raw.contact,
    footer: raw.footer,
  };
  if (raw.paymentInfo !== undefined) {
    result.paymentInfo = raw.paymentInfo;
  }
  return result;
}

// Deep merge helper that strictly preserves saved Firestore values
function mergeWithDefaults(rawData: any): SiteConfig {
  if (!rawData || typeof rawData !== 'object') {
    return mergeWithDefaults(DEFAULT_SITE_CONFIG);
  }

  const data = migrateLegacyBrandText(rawData);

  const paragraphs: string[] =
    Array.isArray(data.about?.paragraphs) && data.about.paragraphs.length > 0
      ? data.about.paragraphs
      : data.about?.bioParagraph1 || data.about?.bioParagraph2
      ? [data.about.bioParagraph1, data.about.bioParagraph2].filter(Boolean)
      : DEFAULT_SITE_CONFIG.about.paragraphs;

  const bioParagraph1 =
    data.about?.bioParagraph1 !== undefined ? data.about.bioParagraph1 : paragraphs[0] || '';
  const bioParagraph2 =
    data.about?.bioParagraph2 !== undefined ? data.about.bioParagraph2 : paragraphs[1] || '';

  const merged: SiteConfig = {
    hero: {
      ...DEFAULT_SITE_CONFIG.hero,
      ...(data.hero || {}),
      overlayDarkness:
        data.hero?.overlayDarkness !== undefined && data.hero?.overlayDarkness !== null
          ? Number(data.hero.overlayDarkness)
          : DEFAULT_SITE_CONFIG.hero.overlayDarkness ?? 0,
    },
    about: {
      ...DEFAULT_SITE_CONFIG.about,
      ...(data.about || {}),
      coachTitle:
        data.about?.coachTitle !== undefined
          ? data.about.coachTitle
          : data.about?.subtitle || DEFAULT_SITE_CONFIG.about.subtitle,
      primaryPhoto:
        data.about?.primaryPhoto !== undefined
          ? data.about.primaryPhoto
          : data.about?.primaryImage || DEFAULT_SITE_CONFIG.about.primaryPhoto,
      primaryImage:
        data.about?.primaryPhoto !== undefined
          ? data.about.primaryPhoto
          : data.about?.primaryImage || DEFAULT_SITE_CONFIG.about.primaryPhoto,
      secondaryPhoto:
        data.about?.secondaryPhoto !== undefined
          ? data.about.secondaryPhoto
          : data.about?.secondaryImage || DEFAULT_SITE_CONFIG.about.secondaryPhoto,
      secondaryImage:
        data.about?.secondaryPhoto !== undefined
          ? data.about.secondaryPhoto
          : data.about?.secondaryImage || DEFAULT_SITE_CONFIG.about.secondaryPhoto,
      paragraphs,
      bioParagraph1,
      bioParagraph2,
      credentials: Array.isArray(data.about?.credentials)
        ? data.about.credentials
        : DEFAULT_SITE_CONFIG.about.credentials,
      stats: Array.isArray(data.about?.stats)
        ? data.about.stats
        : DEFAULT_SITE_CONFIG.about.stats,
    },
    subscription: {
      ...DEFAULT_SITE_CONFIG.subscription!,
      ...(data.subscription || {}),
      reels: Array.isArray(data.subscription?.reels)
        ? data.subscription.reels
        : DEFAULT_SITE_CONFIG.subscription!.reels,
    },
    calculator: {
      ...DEFAULT_SITE_CONFIG.calculator,
      ...(data.calculator || {}),
    },
    plans: {
      ...DEFAULT_SITE_CONFIG.plans,
      ...(data.plans || {}),
      plans:
        Array.isArray(data.plans?.plans) && data.plans.plans.length > 0
          ? data.plans.plans.map((p: any) =>
              normalizePlan({
                ...p,
                imageUrl: p.imageUrl || p.image || '',
                image: p.imageUrl || p.image || '',
              })
            )
          : DEFAULT_SITE_CONFIG.plans.plans.map(normalizePlan),
    },
    paymentInfo: data.paymentInfo || undefined,
    transformations: {
      ...DEFAULT_SITE_CONFIG.transformations,
      ...(data.transformations || {}),
      items: Array.isArray(data.transformations?.items)
        ? data.transformations.items
        : data.transformations !== undefined
        ? []
        : DEFAULT_SITE_CONFIG.transformations.items,
    },
    choices: {
      ...DEFAULT_SITE_CONFIG.choices!,
      ...(data.choices || {}),
      features: Array.isArray(data.choices?.features)
        ? data.choices.features
        : DEFAULT_SITE_CONFIG.choices!.features,
    },
    contact: {
      ...DEFAULT_SITE_CONFIG.contact,
      ...(data.contact || {}),
      socials: { ...DEFAULT_SITE_CONFIG.contact.socials, ...(data.contact?.socials || {}) },
    },
    footer: {
      ...DEFAULT_SITE_CONFIG.footer,
      ...(data.footer || {}),
    },
  };

  return merged;
}

export function useSiteConfig() {
  const initialConfig = mergeWithDefaults(DEFAULT_SITE_CONFIG);
  const [config, setConfig] = useState<SiteConfig>(initialConfig);
  const latestConfigRef = useRef<SiteConfig>(initialConfig);
  latestConfigRef.current = config;

  const [loading, setLoading] = useState(true);
  const [isCloudInitialized, setIsCloudInitialized] = useState(false);
  const [syncStatus, setSyncStatus] = useState<'synced' | 'saving' | 'error'>('synced');
  const [syncError, setSyncError] = useState<string | null>(null);
  const [hasSavedNotice, setHasSavedNotice] = useState(false);
  const [hasUnsavedChanges, setHasUnsavedChanges] = useState(false);

  const debounceTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const isSavingRef = useRef(false);
  const pendingLocalEditsRef = useRef(false);
  const queuedSaveRef = useRef(false);
  const lastPersistedJsonRef = useRef<string | null>(null);
  const savedNoticeTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  const showSavedNotice = useCallback(() => {
    setHasSavedNotice(true);
    if (savedNoticeTimerRef.current) {
      clearTimeout(savedNoticeTimerRef.current);
    }
    savedNoticeTimerRef.current = setTimeout(() => setHasSavedNotice(false), 2500);
  }, []);

  // Save to Central Firestore Database with coalescing & no-op skip
  const persistToFirestore = useCallback(
    async (newConfig: SiteConfig, forceWrite = false): Promise<{ success: boolean; error?: string }> => {
      const canonical = pickCanonicalSiteConfig(newConfig);
      const canonicalSanitized = sanitizeForFirestore(canonical);
      const canonicalJson = JSON.stringify(canonicalSanitized);

      // Skip redundant no-op writes unless explicitly forced when cloud doc doesn't exist yet
      if (!forceWrite && lastPersistedJsonRef.current === canonicalJson) {
        pendingLocalEditsRef.current = false;
        setHasUnsavedChanges(false);
        setSyncStatus('synced');
        setSyncError(null);
        return { success: true };
      }

      if (isSavingRef.current) {
        queuedSaveRef.current = true;
        return { success: true };
      }

      isSavingRef.current = true;
      setSyncStatus('saving');
      setSyncError(null);

      try {
        const docRef = doc(db, COLLECTION_NAME, DOC_ID);
        const payload = sanitizeForFirestore({
          ...canonicalSanitized,
          _lastUpdated: new Date().toISOString(),
          _timestamp: Date.now(),
        });

        // Guard against Firestore 1MB document limit
        const payloadJson = JSON.stringify(payload);
        const sizeInBytes = new Blob([payloadJson]).size;
        if (sizeInBytes > 950000) {
          throw new Error(
            `حجم البيانات (${Math.round(sizeInBytes / 1024)} KB) كبير جداً ويتجاوز الحد المسموح به في قاعدة البيانات (1MB). يرجى تقليل حجم الصور المرفوعة أو استخدام روابط صور مباشرة.`
          );
        }

        await setDoc(docRef, payload);

        lastPersistedJsonRef.current = canonicalJson;
        pendingLocalEditsRef.current = false;
        setHasUnsavedChanges(false);
        setIsCloudInitialized(true);
        setSyncStatus('synced');
        setSyncError(null);
        showSavedNotice();
        return { success: true };
      } catch (err: any) {
        console.error('CRITICAL: Error saving site config to Firestore database:', err);
        setSyncStatus('error');
        setSyncError(err?.message || 'فشل الحفظ في قاعدة البيانات المركزية');
        if (isFirestorePermissionError(err)) {
          handleFirestoreError(err, OperationType.WRITE, `${COLLECTION_NAME}/${DOC_ID}`);
        }
        return { success: false, error: err?.message || 'Database save failed' };
      } finally {
        isSavingRef.current = false;
        if (queuedSaveRef.current) {
          queuedSaveRef.current = false;
          void persistToFirestore(latestConfigRef.current);
        }
      }
    },
    [showSavedNotice]
  );

  // Queue debounced save (>= 1s to respect Firestore quota best practices)
  const triggerDebouncedSave = useCallback(
    (newConfig: SiteConfig) => {
      if (debounceTimerRef.current) {
        clearTimeout(debounceTimerRef.current);
      }
      pendingLocalEditsRef.current = true;
      setHasUnsavedChanges(true);
      setSyncStatus('saving');
      debounceTimerRef.current = setTimeout(() => {
        debounceTimerRef.current = null;
        void persistToFirestore(latestConfigRef.current);
      }, SAVE_DEBOUNCE_MS);
    },
    [persistToFirestore]
  );

  // Flush any pending debounced or dirty state immediately
  const flushPendingSave = useCallback(async (): Promise<{ success: boolean; error?: string }> => {
    if (debounceTimerRef.current) {
      clearTimeout(debounceTimerRef.current);
      debounceTimerRef.current = null;
      return await persistToFirestore(latestConfigRef.current);
    }
    if (pendingLocalEditsRef.current) {
      return await persistToFirestore(latestConfigRef.current);
    }
    return { success: true };
  }, [persistToFirestore]);

  // Warn user if leaving page with unsaved changes
  useEffect(() => {
    const handleBeforeUnload = (e: BeforeUnloadEvent) => {
      if (debounceTimerRef.current || pendingLocalEditsRef.current || isSavingRef.current) {
        if (debounceTimerRef.current) {
          clearTimeout(debounceTimerRef.current);
          debounceTimerRef.current = null;
          void persistToFirestore(latestConfigRef.current);
        }
        e.preventDefault();
      }
    };
    window.addEventListener('beforeunload', handleBeforeUnload);
    return () => window.removeEventListener('beforeunload', handleBeforeUnload);
  }, [persistToFirestore]);

  // Real-time listener: Central Firestore Database is the single source of truth
  useEffect(() => {
    const docRef = doc(db, COLLECTION_NAME, DOC_ID);

    const unsubscribe = onSnapshot(
      docRef,
      (docSnap) => {
        if (docSnap.exists()) {
          const remoteData = docSnap.data();
          const mergedConfig = mergeWithDefaults(remoteData);
          setIsCloudInitialized(true);

          // Avoid overwriting active unsaved local drafts while debouncing/saving
          if (!pendingLocalEditsRef.current && !isSavingRef.current && !docSnap.metadata.hasPendingWrites) {
            const canonicalJson = JSON.stringify(sanitizeForFirestore(pickCanonicalSiteConfig(mergedConfig)));
            lastPersistedJsonRef.current = canonicalJson;
            latestConfigRef.current = mergedConfig;
            setConfig(mergedConfig);
            setSyncStatus('synced');
            setSyncError(null);
          }
          setLoading(false);
        } else {
          // Document does not exist in Firestore yet: never overwrite cloud DB automatically from listener
          setIsCloudInitialized(false);
          setLoading(false);
        }
      },
      (error) => {
        console.error('Firestore site_config real-time listener error:', error);
        setSyncStatus('error');
        setSyncError(error?.message || 'فشل الاتصال بقاعدة البيانات المركزية');
        setLoading(false);
        if (isFirestorePermissionError(error)) {
          handleFirestoreError(error, OperationType.GET, `${COLLECTION_NAME}/${DOC_ID}`);
        }
      }
    );

    return () => {
      unsubscribe();
      if (debounceTimerRef.current) {
        clearTimeout(debounceTimerRef.current);
        debounceTimerRef.current = null;
      }
      if (savedNoticeTimerRef.current) {
        clearTimeout(savedNoticeTimerRef.current);
        savedNoticeTimerRef.current = null;
      }
    };
  }, []);

  const updateConfig = useCallback(
    (updater: Partial<SiteConfig> | ((prev: SiteConfig) => SiteConfig), immediate = false) => {
      const prev = latestConfigRef.current;
      const next = typeof updater === 'function' ? updater(prev) : { ...prev, ...updater };
      latestConfigRef.current = next;
      setConfig(next);

      if (immediate) {
        if (debounceTimerRef.current) {
          clearTimeout(debounceTimerRef.current);
          debounceTimerRef.current = null;
        }
        pendingLocalEditsRef.current = true;
        setHasUnsavedChanges(true);
        return persistToFirestore(next);
      } else {
        triggerDebouncedSave(next);
        return Promise.resolve({ success: true });
      }
    },
    [persistToFirestore, triggerDebouncedSave]
  );

  const updateHero = useCallback(
    (heroUpdates: Partial<SiteConfig['hero']>) => {
      void updateConfig((prev) => ({ ...prev, hero: { ...prev.hero, ...heroUpdates } }));
    },
    [updateConfig]
  );

  const updateAbout = useCallback(
    (aboutUpdates: Partial<SiteConfig['about']>, immediate = false) => {
      void updateConfig((prev) => {
        const normalized = { ...aboutUpdates };
        if (normalized.primaryPhoto !== undefined && normalized.primaryImage === undefined) {
          normalized.primaryImage = normalized.primaryPhoto;
        }
        if (normalized.primaryImage !== undefined && normalized.primaryPhoto === undefined) {
          normalized.primaryPhoto = normalized.primaryImage;
        }
        if (normalized.secondaryPhoto !== undefined && normalized.secondaryImage === undefined) {
          normalized.secondaryImage = normalized.secondaryPhoto;
        }
        if (normalized.secondaryImage !== undefined && normalized.secondaryPhoto === undefined) {
          normalized.secondaryPhoto = normalized.secondaryImage;
        }

        const nextAbout = { ...prev.about, ...normalized };

        // Keep bioParagraph1/bioParagraph2 and paragraphs array strictly synchronized
        if (normalized.bioParagraph1 !== undefined || normalized.bioParagraph2 !== undefined) {
          const p1 = nextAbout.bioParagraph1 ?? prev.about.paragraphs?.[0] ?? '';
          const p2 = nextAbout.bioParagraph2 ?? prev.about.paragraphs?.[1] ?? '';
          const rest = (prev.about.paragraphs || []).slice(2);
          nextAbout.paragraphs = [p1, p2, ...rest].filter((p) => typeof p === 'string' && p.trim().length > 0);
        } else if (normalized.paragraphs !== undefined) {
          nextAbout.bioParagraph1 = normalized.paragraphs[0] || '';
          nextAbout.bioParagraph2 = normalized.paragraphs[1] || '';
        }

        return { ...prev, about: nextAbout };
      }, immediate);
    },
    [updateConfig]
  );

  const updateSubscription = useCallback(
    (subUpdates: Partial<NonNullable<SiteConfig['subscription']>>) => {
      void updateConfig((prev) => ({
        ...prev,
        subscription: { ...(prev.subscription || DEFAULT_SITE_CONFIG.subscription!), ...subUpdates },
      }));
    },
    [updateConfig]
  );

  const updateCalculator = useCallback(
    (calcUpdates: Partial<NonNullable<SiteConfig['calculator']>>) => {
      void updateConfig((prev) => ({
        ...prev,
        calculator: { ...(prev.calculator || DEFAULT_SITE_CONFIG.calculator), ...calcUpdates },
      }));
    },
    [updateConfig]
  );

  const updatePlans = useCallback(
    (plansUpdates: Partial<SiteConfig['plans']>) => {
      void updateConfig((prev) => ({ ...prev, plans: { ...prev.plans, ...plansUpdates } }));
    },
    [updateConfig]
  );

  const updateTransformations = useCallback(
    (transformationsUpdates: Partial<SiteConfig['transformations']>, immediate = false) => {
      void updateConfig(
        (prev) => ({
          ...prev,
          transformations: { ...prev.transformations, ...transformationsUpdates },
        }),
        immediate
      );
    },
    [updateConfig]
  );

  const deleteTransformation = useCallback(
    async (targetIdOrIndex: string | number): Promise<{ success: boolean; error?: string }> => {
      const currentConfig = latestConfigRef.current;
      const currentItems = currentConfig.transformations?.items || [];

      const nextItems =
        typeof targetIdOrIndex === 'number'
          ? currentItems.filter((_, i) => i !== targetIdOrIndex)
          : currentItems.filter(
              (item, i) =>
                item.id !== targetIdOrIndex &&
                `trans-item-${i}` !== targetIdOrIndex &&
                `trans-${i}` !== targetIdOrIndex
            );

      const nextConfig: SiteConfig = {
        ...currentConfig,
        transformations: {
          ...currentConfig.transformations,
          items: nextItems,
        },
      };

      latestConfigRef.current = nextConfig;
      setConfig(nextConfig);
      if (debounceTimerRef.current) {
        clearTimeout(debounceTimerRef.current);
        debounceTimerRef.current = null;
      }
      pendingLocalEditsRef.current = true;
      setHasUnsavedChanges(true);

      return await persistToFirestore(nextConfig, true);
    },
    [persistToFirestore]
  );

  const updateChoices = useCallback(
    (choicesUpdates: Partial<NonNullable<SiteConfig['choices']>>) => {
      void updateConfig((prev) => ({
        ...prev,
        choices: { ...(prev.choices || DEFAULT_SITE_CONFIG.choices!), ...choicesUpdates },
      }));
    },
    [updateConfig]
  );

  const updateContact = useCallback(
    (contactUpdates: Partial<SiteConfig['contact']>) => {
      void updateConfig((prev) => ({ ...prev, contact: { ...prev.contact, ...contactUpdates } }));
    },
    [updateConfig]
  );

  const updateFooter = useCallback(
    (footerUpdates: Partial<SiteConfig['footer']>) => {
      void updateConfig((prev) => ({ ...prev, footer: { ...prev.footer, ...footerUpdates } }));
    },
    [updateConfig]
  );

  const updatePaymentInfo = useCallback(
    (paymentUpdates: Partial<NonNullable<SiteConfig['paymentInfo']>>, immediate = false) => {
      void updateConfig(
        (prev) => ({
          ...prev,
          paymentInfo: {
            ...(prev.paymentInfo || {}),
            ...paymentUpdates,
          },
        }),
        immediate
      );
    },
    [updateConfig]
  );

  const saveAllChangesImmediately = useCallback(async (): Promise<{ success: boolean; error?: string }> => {
    if (debounceTimerRef.current) {
      clearTimeout(debounceTimerRef.current);
      debounceTimerRef.current = null;
    }
    return await persistToFirestore(latestConfigRef.current, !isCloudInitialized);
  }, [persistToFirestore, isCloudInitialized]);

  const retrySave = useCallback(async (): Promise<{ success: boolean; error?: string }> => {
    if (debounceTimerRef.current) {
      clearTimeout(debounceTimerRef.current);
      debounceTimerRef.current = null;
    }
    return await persistToFirestore(latestConfigRef.current, true);
  }, [persistToFirestore]);

  const resetToDefaults = useCallback(async (): Promise<{ success: boolean; error?: string }> => {
    if (debounceTimerRef.current) {
      clearTimeout(debounceTimerRef.current);
      debounceTimerRef.current = null;
    }
    const defaultsMerged = mergeWithDefaults(DEFAULT_SITE_CONFIG);
    latestConfigRef.current = defaultsMerged;
    setConfig(defaultsMerged);
    pendingLocalEditsRef.current = true;
    setHasUnsavedChanges(true);
    return await persistToFirestore(defaultsMerged, true);
  }, [persistToFirestore]);

  const exportConfigJSON = useCallback(() => {
    const dataStr = 'data:text/json;charset=utf-8,' + encodeURIComponent(JSON.stringify(config, null, 2));
    const downloadAnchor = document.createElement('a');
    downloadAnchor.setAttribute('href', dataStr);
    downloadAnchor.setAttribute('download', 'coach_maryam_fitness_backup.json');
    document.body.appendChild(downloadAnchor);
    downloadAnchor.click();
    downloadAnchor.remove();
  }, [config]);

  const importConfigJSON = useCallback(
    async (jsonString: string): Promise<{ success: boolean; error?: string }> => {
      try {
        const parsed = JSON.parse(jsonString);
        const merged = mergeWithDefaults(parsed);
        if (debounceTimerRef.current) {
          clearTimeout(debounceTimerRef.current);
          debounceTimerRef.current = null;
        }
        latestConfigRef.current = merged;
        setConfig(merged);
        pendingLocalEditsRef.current = true;
        setHasUnsavedChanges(true);
        return await persistToFirestore(merged, true);
      } catch (err: unknown) {
        return { success: false, error: err instanceof Error ? err.message : 'Invalid JSON file format' };
      }
    },
    [persistToFirestore]
  );

  return {
    config,
    loading,
    isCloudInitialized,
    syncStatus,
    syncError,
    hasSavedNotice,
    hasUnsavedChanges,
    updateConfig,
    updateHero,
    updateAbout,
    updateSubscription,
    updateCalculator,
    updatePlans,
    updateTransformations,
    deleteTransformation,
    updateChoices,
    updateContact,
    updateFooter,
    updatePaymentInfo,
    saveAllChangesImmediately,
    retrySave,
    flushPendingSave,
    resetToDefaults,
    exportConfigJSON,
    importConfigJSON,
  };
}
