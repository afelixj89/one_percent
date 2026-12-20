import AsyncStorage from '@react-native-async-storage/async-storage';
import { collection, deleteDoc, doc, getDocsFromServer, setDoc } from '@firebase/firestore';

import { auth, db } from './firebase';
import { WorkoutSession } from './types';

const storageKey = (kind: string, uid: string) => `onepercent:${kind}:${uid}`;

let queue: Promise<unknown> = Promise.resolve();

function inOrder<T>(task: () => Promise<T>): Promise<T> {
  const result = queue.then(task, task);
  queue = result.catch(() => undefined);
  return result;
}

export function withTimeout<T>(promise: Promise<T>, ms = 6000): Promise<T> {
  return new Promise((resolve, reject) => {
    const timer = setTimeout(() => reject(new Error('timeout')), ms);
    promise.then(
      (value) => {
        clearTimeout(timer);
        resolve(value);
      },
      (error) => {
        clearTimeout(timer);
        reject(error);
      }
    );
  });
}

async function readList(key: string): Promise<WorkoutSession[]> {
  try {
    const raw = await AsyncStorage.getItem(key);
    return raw ? (JSON.parse(raw) as WorkoutSession[]) : [];
  } catch {
    return [];
  }
}

function sessionsCollection(uid: string) {
  return collection(db, 'users', uid, 'sessions');
}

function upload(uid: string, session: WorkoutSession) {
  const sent = JSON.stringify(session);
  setDoc(doc(sessionsCollection(uid), session.id), session)
    .then(() =>
      inOrder(async () => {
        const key = storageKey('pending', uid);
        const pending = await readList(key);
        await AsyncStorage.setItem(key, JSON.stringify(pending.filter((s) => JSON.stringify(s) !== sent)));
      })
    )
    .catch(() => undefined);
}

async function loadAll(): Promise<WorkoutSession[]> {
  const uid = auth.currentUser?.uid;
  if (!uid) return [];
  const cacheKey = storageKey('sessions', uid);
  let stored: WorkoutSession[];
  try {
    const snapshot = await withTimeout(getDocsFromServer(sessionsCollection(uid)));
    stored = snapshot.docs.map((d) => d.data() as WorkoutSession);
    await AsyncStorage.setItem(cacheKey, JSON.stringify(stored));
  } catch {
    stored = await readList(cacheKey);
  }
  const pending = await inOrder(() => readList(storageKey('pending', uid)));
  pending.forEach((s) => upload(uid, s));
  const byId = new Map(stored.map((s) => [s.id, s]));
  pending.forEach((s) => byId.set(s.id, s));
  return [...byId.values()].sort((a, b) => a.date.localeCompare(b.date));
}

export const getAllSessions = loadAll;

export function withSets(all: WorkoutSession[]): WorkoutSession[] {
  return all
    .map((s) => ({
      ...s,
      exercises: s.exercises.filter((e) => e.strengthSets.length + e.cardioSets.length > 0),
    }))
    .filter((s) => s.exercises.length > 0);
}

export async function getSessions(): Promise<WorkoutSession[]> {
  return withSets(await loadAll());
}

export async function getSession(id: string): Promise<WorkoutSession | undefined> {
  return (await loadAll()).find((s) => s.id === id);
}

export async function saveSession(session: WorkoutSession): Promise<void> {
  const uid = auth.currentUser?.uid;
  if (!uid) throw new Error('Not signed in');
  const clean = JSON.parse(JSON.stringify(session)) as WorkoutSession;
  await inOrder(async () => {
    const key = storageKey('pending', uid);
    const pending = await readList(key);
    await AsyncStorage.setItem(key, JSON.stringify([...pending.filter((s) => s.id !== clean.id), clean]));
  });
  upload(uid, clean);
}

export async function deleteSession(sessionId: string): Promise<void> {
  const uid = auth.currentUser?.uid;
  if (!uid) throw new Error('Not signed in');
  await deleteDoc(doc(sessionsCollection(uid), sessionId));
}
