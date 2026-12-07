import { initializeApp } from 'firebase/app';
import {
  createUserWithEmailAndPassword,
  getAuth,
  onAuthStateChanged,
  signInWithEmailAndPassword,
  signOut,
  updateProfile,
  type User,
} from 'firebase/auth';
import {
  collection,
  doc,
  getDoc,
  getDocFromServer,
  getDocs,
  getFirestore,
  limit,
  query,
  serverTimestamp,
  setDoc,
  where,
  writeBatch,
} from 'firebase/firestore';
import firebaseConfig from '../firebase-applet-config.json';
import type { Gender, ProgressMap, UserProfile } from './types';

const app = initializeApp(firebaseConfig);
export const db = getFirestore(app, firebaseConfig.firestoreDatabaseId);
export const auth = getAuth(app);

export enum OperationType {
  CREATE = 'create',
  UPDATE = 'update',
  DELETE = 'delete',
  LIST = 'list',
  GET = 'get',
  WRITE = 'write',
}

export interface FirestoreErrorInfo {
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
  };
}

export function handleFirestoreError(
  error: unknown,
  operationType: OperationType,
  path: string | null
): never {
  const errInfo: FirestoreErrorInfo = {
    error: error instanceof Error ? error.message : String(error),
    authInfo: {
      userId: auth.currentUser?.uid,
      email: auth.currentUser?.email,
      emailVerified: auth.currentUser?.emailVerified,
      isAnonymous: auth.currentUser?.isAnonymous,
      tenantId: auth.currentUser?.tenantId,
      providerInfo:
        auth.currentUser?.providerData?.map((provider) => ({
          providerId: provider.providerId,
          email: provider.email,
        })) || [],
    },
    operationType,
    path,
  };
  console.error('Firestore Error: ', JSON.stringify(errInfo));
  throw new Error(JSON.stringify(errInfo));
}

async function testConnection() {
  try {
    await getDocFromServer(doc(db, 'test', 'connection'));
  } catch (error) {
    if (
      error instanceof Error &&
      error.message.includes('the client is offline')
    ) {
      console.error('Please check your Firebase configuration.');
    }
  }
}
void testConnection();

export function stationKey(levelId: number, stationId: number): string {
  return `L${levelId}_S${stationId}`;
}

export async function registerWithProfile(params: {
  name: string;
  email: string;
  password: string;
  birthDate: string;
  gender: Gender;
}): Promise<UserProfile> {
  const cred = await createUserWithEmailAndPassword(
    auth,
    params.email.trim(),
    params.password
  );
  const user = cred.user;
  await updateProfile(user, { displayName: params.name.trim() });

  const userPath = `users/${user.uid}`;
  const profile: UserProfile = {
    uid: user.uid,
    name: params.name.trim(),
    email: params.email.trim(),
    birthDate: params.birthDate,
    gender: params.gender,
    totalScore: 0,
    completedCount: 0,
  };

  try {
    await setDoc(doc(db, 'users', user.uid), {
      ...profile,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, userPath);
  }

  return profile;
}

export async function loginWithEmail(
  email: string,
  password: string
): Promise<User> {
  const cred = await signInWithEmailAndPassword(auth, email.trim(), password);
  return cred.user;
}

export async function logoutUser(): Promise<void> {
  await signOut(auth);
}

export async function loadUserData(uid: string): Promise<{
  profile: UserProfile | null;
  stations: ProgressMap;
}> {
  const userDocPath = `users/${uid}`;
  let profile: UserProfile | null = null;

  try {
    const snap = await getDoc(doc(db, 'users', uid));
    if (snap.exists()) {
      const data = snap.data();
      profile = {
        uid: String(data.uid ?? uid),
        name: String(data.name ?? ''),
        email: String(data.email ?? ''),
        birthDate: String(data.birthDate ?? ''),
        gender: data.gender === 'female' ? 'female' : 'male',
        totalScore: Number(data.totalScore ?? 0),
        completedCount: Number(data.completedCount ?? 0),
      };
    }
  } catch (error) {
    handleFirestoreError(error, OperationType.GET, userDocPath);
  }

  const stationsPath = `users/${uid}/stations`;
  const stations: ProgressMap = {};
  try {
    const q = query(
      collection(db, 'users', uid, 'stations'),
      where('userId', '==', uid),
      limit(200)
    );
    const snap = await getDocs(q);
    snap.forEach((docSnap) => {
      const d = docSnap.data();
      const key = `${d.levelId}-${d.stationId}`;
      stations[key] = {
        completed: Boolean(d.completed),
        bestScore: Number(d.bestScore ?? 0),
        bestAccuracy: Number(d.bestAccuracy ?? 0),
        stars: Number(d.stars ?? 0),
      };
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, stationsPath);
  }

  return { profile, stations };
}

export async function saveStationProgress(params: {
  profile: UserProfile;
  levelId: number;
  stationId: number;
  completed: boolean;
  bestScore: number;
  bestAccuracy: number;
  stars: number;
  newTotalScore: number;
  newCompletedCount: number;
}): Promise<void> {
  const uid = params.profile.uid;
  const sKey = stationKey(params.levelId, params.stationId);
  const stationPath = `users/${uid}/stations/${sKey}`;

  try {
    const batch = writeBatch(db);
    const stationRef = doc(db, 'users', uid, 'stations', sKey);
    const userRef = doc(db, 'users', uid);

    batch.set(stationRef, {
      userId: uid,
      levelId: params.levelId,
      stationId: params.stationId,
      completed: params.completed,
      bestScore: params.bestScore,
      bestAccuracy: params.bestAccuracy,
      stars: params.stars,
      updatedAt: serverTimestamp(),
    });

    batch.update(userRef, {
      totalScore: params.newTotalScore,
      completedCount: params.newCompletedCount,
      updatedAt: serverTimestamp(),
    });

    await batch.commit();
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, stationPath);
  }
}

export { onAuthStateChanged };
export type { User };
