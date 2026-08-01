// auth.js
// Handles Google Sign-In only. No separate registration page/form.
// Login is never forced on page load — it is only triggered when
// requireLogin() is called from a click handler (comment/reply/like).

import { auth, db } from "./firebase-config.js";
import {
  GoogleAuthProvider,
  signInWithPopup,
  onAuthStateChanged,
  signOut
} from "https://www.gstatic.com/firebasejs/10.12.2/firebase-auth.js";
import {
  doc,
  getDoc,
  setDoc,
  serverTimestamp
} from "https://www.gstatic.com/firebasejs/10.12.2/firebase-firestore.js";

const provider = new GoogleAuthProvider();

export function getCurrentUser() {
  return auth.currentUser;
}

/**
 * Opens the Google popup if needed, then calls onSuccess(user).
 * If already signed in, calls onSuccess(user) immediately — no popup.
 */
export function requireLogin(onSuccess, onError) {
  if (auth.currentUser) {
    onSuccess(auth.currentUser);
    return;
  }
  signInWithPopup(auth, provider)
    .then(async (result) => {
      await saveUserProfile(result.user);
      onSuccess(result.user);
    })
    .catch((err) => {
      console.error("PH Auth error:", err);
      if (onError) onError(err);
    });
}

export function logout() {
  return signOut(auth);
}

/** Creates the user doc on first login, refreshes name/photo after. */
async function saveUserProfile(user) {
  const ref = doc(db, "users", user.uid);
  const snap = await getDoc(ref);
  if (!snap.exists()) {
    await setDoc(ref, {
      uid: user.uid,
      displayName: user.displayName || "PythonHindii User",
      photoURL: user.photoURL || "",
      email: user.email || "",
      joinedAt: serverTimestamp()
    });
  } else {
    await setDoc(
      ref,
      {
        displayName: user.displayName || "PythonHindii User",
        photoURL: user.photoURL || ""
      },
      { merge: true }
    );
  }
}

/** Fires immediately with current state, then on every change. */
export function watchAuth(callback) {
  return onAuthStateChanged(auth, callback);
}
