import { useCallback, useRef, useState } from 'react';

const CONSENT_STORAGE_KEY = 'aesthetic_sim_disclaimer_subject_v1';

/**
 * Generates a lightweight stable fingerprint for the current patient/subject image
 * so consent is confirmed once per session/subject without nagging on iterative edits,
 * while automatically re-prompting when a brand-new client photo is uploaded.
 */
export function getSubjectImageFingerprint(imageDataUrl?: string | null): string {
  if (!imageDataUrl) return 'session-default';
  const len = imageDataUrl.length;
  const head = imageDataUrl.slice(0, 48);
  const midStart = Math.max(0, Math.floor(len / 2) - 24);
  const mid = imageDataUrl.slice(midStart, midStart + 48);
  const tail = imageDataUrl.slice(Math.max(0, len - 48));
  return `${len}:${head}:${mid}:${tail}`;
}

function readStoredConsentSubject(): string | null {
  try {
    return window.sessionStorage.getItem(CONSENT_STORAGE_KEY);
  } catch {
    return null;
  }
}

function writeStoredConsentSubject(fingerprint: string): void {
  try {
    window.sessionStorage.setItem(CONSENT_STORAGE_KEY, fingerprint);
  } catch {
    // Ignore storage quota / privacy mode failures
  }
}

export function useSimulationConsent() {
  const [isConsentOpen, setIsConsentOpen] = useState(false);
  const [consentedFingerprint, setConsentedFingerprint] = useState<string | null>(() =>
    typeof window !== 'undefined' ? readStoredConsentSubject() : null
  );

  const pendingActionRef = useRef<(() => void) | null>(null);
  const pendingFingerprintRef = useRef<string>('session-default');

  const hasConsentFor = useCallback(
    (imageDataUrl?: string | null): boolean => {
      const fp = getSubjectImageFingerprint(imageDataUrl);
      const current = consentedFingerprint || readStoredConsentSubject();
      return current === fp;
    },
    [consentedFingerprint]
  );

  const requireConsent = useCallback(
    (imageDataUrl: string | null | undefined, action: () => void) => {
      const fp = getSubjectImageFingerprint(imageDataUrl);
      const current = consentedFingerprint || readStoredConsentSubject();
      if (current === fp) {
        action();
        return;
      }
      pendingFingerprintRef.current = fp;
      pendingActionRef.current = action;
      setIsConsentOpen(true);
    },
    [consentedFingerprint]
  );

  const handleConfirmConsent = useCallback(() => {
    const fp = pendingFingerprintRef.current;
    writeStoredConsentSubject(fp);
    setConsentedFingerprint(fp);
    setIsConsentOpen(false);
    const nextAction = pendingActionRef.current;
    pendingActionRef.current = null;
    if (nextAction) {
      nextAction();
    }
  }, []);

  const handleCancelConsent = useCallback(() => {
    pendingActionRef.current = null;
    setIsConsentOpen(false);
  }, []);

  return {
    isConsentOpen,
    hasConsentFor,
    requireConsent,
    handleConfirmConsent,
    handleCancelConsent
  };
}
