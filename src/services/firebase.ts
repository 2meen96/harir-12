import { initializeApp } from 'firebase/app';
import { getAuth, signInWithPopup, GoogleAuthProvider, signOut, onAuthStateChanged, User } from 'firebase/auth';
import { initializeFirestore, doc, getDocFromServer, setDoc, serverTimestamp, collection, onSnapshot, query, addDoc, deleteDoc, where } from 'firebase/firestore';
import firebaseConfig from '../../firebase-applet-config.json';
import { useState, useEffect } from 'react';

const app = initializeApp(firebaseConfig);
export const db = initializeFirestore(app, {
  experimentalForceLongPolling: true,
}, firebaseConfig.firestoreDatabaseId);
export const auth = getAuth(app);

enum OperationType {
  CREATE = 'create',
  UPDATE = 'update',
  DELETE = 'delete',
  LIST = 'list',
  GET = 'get',
  WRITE = 'write',
}

interface FirestoreErrorInfo {
  error: string;
  operationType: OperationType;
  path: string | null;
  authInfo: {
    userId?: string | null;
    email?: string | null;
    emailVerified?: boolean | null;
    isAnonymous?: boolean | null;
    tenantId?: string | null;
    providerInfo?: {
      providerId?: string | null;
      email?: string | null;
    }[];
  }
}

function handleFirestoreError(error: unknown, operationType: OperationType, path: string | null) {
  const errInfo: FirestoreErrorInfo = {
    error: error instanceof Error ? error.message : String(error),
    authInfo: {
      userId: auth.currentUser?.uid,
      email: auth.currentUser?.email,
      emailVerified: auth.currentUser?.emailVerified,
      isAnonymous: auth.currentUser?.isAnonymous,
      tenantId: auth.currentUser?.tenantId,
      providerInfo: auth.currentUser?.providerData?.map(provider => ({
        providerId: provider.providerId,
        email: provider.email,
      })) || []
    },
    operationType,
    path
  };
  console.error('Firestore Error: ', JSON.stringify(errInfo));
  throw new Error(JSON.stringify(errInfo));
}

// Data structure models
export interface OfferData {
  serviceId: string;
  offerText: string;
}

export interface CatalogData {
  id: string;
  serviceId: string;
  title: string;
  imageUrl: string;
  createdAt?: any;
}

// Offer Hooks
export function useOffers() {
  const [offers, setOffers] = useState<Record<string, string>>({});
  useEffect(() => {
    const q = query(collection(db, 'offers'));
    const unsub = onSnapshot(q, (snap) => {
      const data: Record<string, string> = {};
      snap.forEach(d => { data[d.id] = d.data().offerText; });
      setOffers(data);
    }, (error) => {
      handleFirestoreError(error, OperationType.LIST, 'offers');
    });
    return () => unsub();
  }, []);
  return offers;
}

export const saveOffer = async (serviceId: string, offerText: string) => {
  try {
    await setDoc(doc(db, 'offers', serviceId), { offerText });
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, `offers/${serviceId}`);
  }
};

export const clearOffer = async (serviceId: string) => {
  try {
    await deleteDoc(doc(db, 'offers', serviceId));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, `offers/${serviceId}`);
  }
};

// Catalog Hooks
export function useCatalogs(filterByServiceId?: string) {
  const [catalogs, setCatalogs] = useState<CatalogData[]>([]);
  useEffect(() => {
    let q = query(collection(db, 'catalogs'));
    if (filterByServiceId) {
      q = query(collection(db, 'catalogs'), where('serviceId', '==', filterByServiceId));
    }
    const unsub = onSnapshot(q, (snap) => {
      setCatalogs(snap.docs.map(d => ({ id: d.id, ...d.data() } as CatalogData)));
    }, (error) => {
      handleFirestoreError(error, OperationType.LIST, 'catalogs');
    });
    return () => unsub();
  }, [filterByServiceId]);
  return catalogs;
}

export const addCatalogItem = async (serviceId: string, title: string, imageUrl: string) => {
  try {
    await addDoc(collection(db, 'catalogs'), {
      serviceId,
      title,
      imageUrl,
      createdAt: serverTimestamp()
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, 'catalogs');
  }
};

export const deleteCatalogItem = async (catalogId: string) => {
  try {
    await deleteDoc(doc(db, 'catalogs', catalogId));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, `catalogs/${catalogId}`);
  }
};

export const loginWithGoogle = async () => {
  const provider = new GoogleAuthProvider();
  try {
    const result = await signInWithPopup(auth, provider);
    const user = result.user;
    
    // Check if user already exists
    const userDocRef = doc(db, 'users', user.uid);
    let userDocSnap;
    try {
      userDocSnap = await getDocFromServer(userDocRef);
    } catch (error) {
       // if permission denied, means we don't have access or document doesn't exist
       userDocSnap = null;
    }
    
    if (!userDocSnap || !userDocSnap.exists()) {
      // Create public user profile
      try {
        await setDoc(userDocRef, {
          displayName: user.displayName || 'Unknown',
          createdAt: serverTimestamp()
        });
        
        // Create private user info
        await setDoc(doc(db, `users/${user.uid}/private/info`), {
          email: user.email || ''
        });
      } catch(error) {
        handleFirestoreError(error, OperationType.WRITE, `users/${user.uid}`);
      }
    } else {
      // If the user exists, we might want to update the displayName if it changed, 
      // but only if we conform to the update security rules.
      // The rules allow updating displayName, but require ONLY displayName in the affected keys
      // and createdAt MUST equal existing createdAt
      const currentData = userDocSnap.data();
      const currentDisplayName = currentData?.displayName;
      const newDisplayName = user.displayName || 'Unknown';
      if (currentDisplayName !== newDisplayName) {
        try {
          await setDoc(userDocRef, {
            displayName: newDisplayName
          }, { merge: true });
        } catch (error) {
          handleFirestoreError(error, OperationType.UPDATE, `users/${user.uid}`);
        }
      }
    }
    
    return user;
  } catch (error) {
    console.error("Login failed", error);
    throw error;
  }
};

export const saveTryOn = async (userId: string, serviceType: string, referenceBase64: string, targetBase64: string, resultBase64: string) => {
  // To avoid 1MB document limit, we omit the giant base64s from Firestore in this demo
  const newId = crypto.randomUUID();
  const newRef = doc(db, 'tryons', newId);
  try {
    await setDoc(newRef, {
      userId,
      serviceType,
      referenceImageUrl: 'base64_data_omitted_for_size',
      targetImageUrl: 'base64_data_omitted_for_size',
      resultImageUrl: 'base64_data_omitted_for_size', // Omitting result base64 due to 1MB document limits
      createdAt: serverTimestamp(),
      status: 'completed'
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, `tryons/${newId}`);
  }
  return newRef.id;
};

export const logout = () => signOut(auth);

// Test connection
async function testConnection() {
  try {
    await getDocFromServer(doc(db, 'test', 'connection'));
  } catch (error: any) {
    if(error instanceof Error && error.message.includes('the client is offline')) {
      console.error("Please check your Firebase configuration.");
    } else if (error?.code === 'permission-denied') {
      console.log('Firebase connection successful (permission denied as expected).');
    } else if (error?.code === 'unavailable') {
      console.warn('Firebase connection unavailable (could be offline or blocked by adblocker).');
    } else {
      console.error('Firebase connection error:', error);
    }
  }
}
testConnection();

export const ADMIN_EMAIL = 'alwashameen96@gmail.com';

export interface ClinicSettings {
  clinicName: string;
  whatsappNumber: string;
  clinicAddress: string;
  workingHours: string;
  updatedAt?: any;
}

export const DEFAULT_CLINIC_SETTINGS: ClinicSettings = {
  clinicName: 'مركز النخبة للطب التجميلي والعناية بالبشرة',
  whatsappNumber: '',
  clinicAddress: 'العنوان الرسمي للعيادة — يُحدَّث من لوحة الإدارة',
  workingHours: 'يومياً من 10:00 صباحاً حتى 9:00 مساءً'
};

export type AppointmentStatus = 'pending' | 'confirmed' | 'completed' | 'cancelled';
export type BookingTimeSlot = 'morning' | 'afternoon' | 'evening';
export type BookingSource = 'mobile' | 'in_clinic';

export interface AppointmentRecord {
  id: string;
  userId: string;
  bookingRef: string;
  patientName: string;
  patientPhone: string;
  serviceType: string;
  serviceTitleAr: string;
  date: string;
  timeSlot: BookingTimeSlot;
  bookingSource: BookingSource;
  consultationSummary: string;
  notes: string;
  resultThumb: string;
  status: AppointmentStatus;
  createdAt?: any;
}

export interface CreateAppointmentInput {
  bookingRef: string;
  patientName: string;
  patientPhone: string;
  serviceType: string;
  serviceTitleAr: string;
  date: string;
  timeSlot: BookingTimeSlot;
  bookingSource: BookingSource;
  consultationSummary: string;
  notes: string;
  resultThumb: string;
}

export function useClinicSettings() {
  const [settings, setSettings] = useState<ClinicSettings>(DEFAULT_CLINIC_SETTINGS);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    const ref = doc(db, 'clinicSettings', 'general');
    const unsub = onSnapshot(
      ref,
      (snap) => {
        if (snap.exists()) {
          const data = snap.data() as Partial<ClinicSettings>;
          setSettings({
            clinicName: data.clinicName || DEFAULT_CLINIC_SETTINGS.clinicName,
            whatsappNumber: data.whatsappNumber || '',
            clinicAddress: data.clinicAddress || DEFAULT_CLINIC_SETTINGS.clinicAddress,
            workingHours: data.workingHours || DEFAULT_CLINIC_SETTINGS.workingHours,
            updatedAt: data.updatedAt
          });
        } else {
          setSettings(DEFAULT_CLINIC_SETTINGS);
        }
        setLoading(false);
      },
      (error) => {
        setLoading(false);
        handleFirestoreError(error, OperationType.GET, 'clinicSettings/general');
      }
    );
    return () => unsub();
  }, []);

  return { settings, loading };
}

export const saveClinicSettings = async (input: Omit<ClinicSettings, 'updatedAt'>) => {
  const payload = {
    clinicName: input.clinicName.trim().slice(0, 150) || DEFAULT_CLINIC_SETTINGS.clinicName,
    whatsappNumber: input.whatsappNumber.replace(/[^\d+]/g, '').slice(0, 32),
    clinicAddress: input.clinicAddress.trim().slice(0, 300),
    workingHours: input.workingHours.trim().slice(0, 150),
    updatedAt: serverTimestamp()
  };

  try {
    await setDoc(doc(db, 'clinicSettings', 'general'), payload);
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, 'clinicSettings/general');
  }
};

async function ensureUserProfileExists(user: User) {
  const userDocRef = doc(db, 'users', user.uid);
  let snap;
  try {
    snap = await getDocFromServer(userDocRef);
  } catch {
    snap = null;
  }

  if (!snap || !snap.exists()) {
    try {
      await setDoc(userDocRef, {
        displayName: (user.displayName || 'مراجع').slice(0, 100),
        createdAt: serverTimestamp()
      });
    } catch (error) {
      handleFirestoreError(error, OperationType.CREATE, `users/${user.uid}`);
    }
  }
}

export const createAppointment = async (input: CreateAppointmentInput): Promise<string> => {
  const currentUser = auth.currentUser;
  if (!currentUser) {
    throw new Error('يجب تسجيل الدخول أولاً لحفظ الحجز في سجل العيادة.');
  }

  await ensureUserProfileExists(currentUser);

  const newId = crypto.randomUUID().replace(/[^a-zA-Z0-9_-]/g, '');
  const ref = doc(db, 'appointments', newId);

  const payload = {
    userId: currentUser.uid.slice(0, 128),
    bookingRef: input.bookingRef.trim().slice(0, 32),
    patientName: input.patientName.trim().slice(0, 120),
    patientPhone: input.patientPhone.trim().slice(0, 32),
    serviceType: input.serviceType.trim().slice(0, 100) || 'consultation',
    serviceTitleAr: input.serviceTitleAr.trim().slice(0, 150) || 'استشارة تجميلية',
    date: input.date.trim().slice(0, 40),
    timeSlot: input.timeSlot,
    bookingSource: input.bookingSource,
    consultationSummary: input.consultationSummary.trim().slice(0, 1500),
    notes: input.notes.trim().slice(0, 600),
    resultThumb: input.resultThumb.length <= 155000 ? input.resultThumb : '',
    status: 'pending' as AppointmentStatus,
    createdAt: serverTimestamp()
  };

  try {
    await setDoc(ref, payload);
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, `appointments/${newId}`);
  }

  return newId;
};

export function useAllAppointments(enabled: boolean) {
  const [appointments, setAppointments] = useState<AppointmentRecord[]>([]);
  const [loading, setLoading] = useState(enabled);

  useEffect(() => {
    if (!enabled) {
      setAppointments([]);
      setLoading(false);
      return;
    }

    setLoading(true);
    const q = query(collection(db, 'appointments'));
    const unsub = onSnapshot(
      q,
      (snap) => {
        const list = snap.docs.map((d) => ({
          id: d.id,
          ...(d.data() as Omit<AppointmentRecord, 'id'>)
        }));
        list.sort((a, b) => {
          const aTime = a.createdAt?.toMillis?.() ?? 0;
          const bTime = b.createdAt?.toMillis?.() ?? 0;
          return bTime - aTime;
        });
        setAppointments(list);
        setLoading(false);
      },
      (error) => {
        setLoading(false);
        handleFirestoreError(error, OperationType.LIST, 'appointments');
      }
    );

    return () => unsub();
  }, [enabled]);

  return { appointments, loading };
}

export const updateAppointmentStatus = async (
  appointmentId: string,
  status: AppointmentStatus
) => {
  try {
    await setDoc(doc(db, 'appointments', appointmentId), { status }, { merge: true });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, `appointments/${appointmentId}`);
  }
};

export const deleteAppointment = async (appointmentId: string) => {
  try {
    await deleteDoc(doc(db, 'appointments', appointmentId));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, `appointments/${appointmentId}`);
  }
};

export function useUserAppointments(userId: string | undefined) {
  const [appointments, setAppointments] = useState<AppointmentRecord[]>([]);
  const [loading, setLoading] = useState(Boolean(userId));

  useEffect(() => {
    if (!userId) {
      setAppointments([]);
      setLoading(false);
      return;
    }

    setLoading(true);
    const q = query(collection(db, 'appointments'), where('userId', '==', userId));
    const unsub = onSnapshot(
      q,
      (snap) => {
        const list = snap.docs.map((d) => ({
          id: d.id,
          ...(d.data() as Omit<AppointmentRecord, 'id'>)
        }));
        list.sort((a, b) => {
          const aTime = a.createdAt?.toMillis?.() ?? 0;
          const bTime = b.createdAt?.toMillis?.() ?? 0;
          return bTime - aTime;
        });
        setAppointments(list);
        setLoading(false);
      },
      (error) => {
        setLoading(false);
        handleFirestoreError(error, OperationType.LIST, `appointments(userId=${userId})`);
      }
    );

    return () => unsub();
  }, [userId]);

  return { appointments, loading };
}

export interface SavedLookRecord {
  id: string;
  userId: string;
  serviceType: string;
  serviceTitleAr: string;
  consultationSummary: string;
  beforeThumb: string;
  resultThumb: string;
  createdAt?: any;
}

export interface SaveLookInput {
  serviceType: string;
  serviceTitleAr: string;
  consultationSummary: string;
  beforeThumb: string;
  resultThumb: string;
}

export const saveLookToHistory = async (input: SaveLookInput): Promise<string> => {
  const currentUser = auth.currentUser;
  if (!currentUser) {
    throw new Error('يجب تسجيل الدخول أولاً لحفظ النتيجة في سجلك الشخصي.');
  }

  if (!input.resultThumb || input.resultThumb.length > 155000) {
    throw new Error('تعذر تجهيز صورة المعاينة للحفظ.');
  }

  await ensureUserProfileExists(currentUser);

  const newId = crypto.randomUUID().replace(/[^a-zA-Z0-9_-]/g, '');
  const ref = doc(db, 'savedLooks', newId);

  const payload = {
    userId: currentUser.uid.slice(0, 128),
    serviceType: input.serviceType.trim().slice(0, 100) || 'aesthetic-simulation',
    serviceTitleAr: input.serviceTitleAr.trim().slice(0, 150) || 'محاكاة تجميلية',
    consultationSummary: input.consultationSummary.trim().slice(0, 1500),
    beforeThumb: input.beforeThumb.length <= 155000 ? input.beforeThumb : '',
    resultThumb: input.resultThumb,
    createdAt: serverTimestamp()
  };

  try {
    await setDoc(ref, payload);
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, `savedLooks/${newId}`);
  }

  return newId;
};

export function useUserSavedLooks(userId: string | undefined) {
  const [looks, setLooks] = useState<SavedLookRecord[]>([]);
  const [loading, setLoading] = useState(Boolean(userId));

  useEffect(() => {
    if (!userId) {
      setLooks([]);
      setLoading(false);
      return;
    }

    setLoading(true);
    const q = query(collection(db, 'savedLooks'), where('userId', '==', userId));
    const unsub = onSnapshot(
      q,
      (snap) => {
        const list = snap.docs.map((d) => ({
          id: d.id,
          ...(d.data() as Omit<SavedLookRecord, 'id'>)
        }));
        list.sort((a, b) => {
          const aTime = a.createdAt?.toMillis?.() ?? 0;
          const bTime = b.createdAt?.toMillis?.() ?? 0;
          return bTime - aTime;
        });
        setLooks(list);
        setLoading(false);
      },
      (error) => {
        setLoading(false);
        handleFirestoreError(error, OperationType.LIST, `savedLooks(userId=${userId})`);
      }
    );

    return () => unsub();
  }, [userId]);

  return { looks, loading };
}

export const deleteSavedLook = async (lookId: string) => {
  try {
    await deleteDoc(doc(db, 'savedLooks', lookId));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, `savedLooks/${lookId}`);
  }
};

export function useAuth() {
  const [user, setUser] = useState<User | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    return onAuthStateChanged(auth, (u) => {
      setUser(u);
      setLoading(false);
    });
  }, []);

  return { user, loading };
}
