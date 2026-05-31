// ════════════════════════════════════════════════════
// firebaseconfig.js — BD Zone Network
// Firebase Config + Initialize + Export
// ════════════════════════════════════════════════════

import { initializeApp } from "https://www.gstatic.com/firebasejs/10.12.0/firebase-app.js";

import { getAuth } from "https://www.gstatic.com/firebasejs/10.12.0/firebase-auth.js";

import { getFirestore } from "https://www.gstatic.com/firebasejs/10.12.0/firebase-firestore.js";

import { getStorage } from "https://www.gstatic.com/firebasejs/10.12.0/firebase-storage.js";

// ─────────────────────────────────────────────
// Firebase Project Config
// ─────────────────────────────────────────────
const firebaseConfig = {
  apiKey: "AIzaSyAr0JAJE6SjCLglGGxYAE-e44s_0OwaTMM",
  authDomain: "bd-zone-network1.firebaseapp.com",
  projectId: "bd-zone-network1",
  storageBucket: "bd-zone-network1.firebasestorage.app",
  messagingSenderId: "633355140398",
  appId: "1:633355140398:web:a804c83e2d1396d2d98ebf",
  measurementId: "G-86SCFVZ4NK"
};

// ─────────────────────────────────────────────
// ImgBB API Key
// ─────────────────────────────────────────────
export const IMGBB_API_KEY =
  "0f13cc2b68675d0b429576ed45c267dc";

// ─────────────────────────────────────────────
// Initialize Firebase
// ─────────────────────────────────────────────
const app = initializeApp(firebaseConfig);

// ─────────────────────────────────────────────
// Export Firebase Services
// ─────────────────────────────────────────────
export const auth = getAuth(app);

export const db = getFirestore(app);

export const storage = getStorage(app);

export default app;