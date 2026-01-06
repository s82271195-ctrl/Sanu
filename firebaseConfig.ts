import { initializeApp } from 'firebase/app';
import { getAuth } from 'firebase/auth';
import { getFirestore } from 'firebase/firestore';
import { getStorage } from 'firebase/storage';

// Safely access import.meta.env using optional chaining to prevent crashes if it's undefined.
// Falls back to the hardcoded key if the env var is missing or not supported.
// Cast to any to avoid type errors when vite/client types are missing
const apiKey = (import.meta as any).env?.VITE_FIREBASE_API_KEY || "AIzaSyAullrDhTsep52qusoBsXeINQF68WkViX0";

const firebaseConfig = {
  apiKey: apiKey,
  authDomain: "social-media-connecting-app.firebaseapp.com",
  databaseURL: "https://social-media-connecting-app-default-rtdb.firebaseio.com",
  projectId: "social-media-connecting-app",
  storageBucket: "social-media-connecting-app.firebasestorage.app",
  messagingSenderId: "388899952404",
  appId: "1:388899952404:web:0d6a0e8efc2de9d2349401"
};

const app = initializeApp(firebaseConfig);
export const db = getFirestore(app);
export const auth = getAuth(app);
export const storage = getStorage(app);