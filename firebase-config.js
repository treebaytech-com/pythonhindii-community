// firebase-config.js
// Single Firebase initialization point. Every other module imports
// `auth` and `db` from here so the SDK is never initialized twice.

import { initializeApp } from "https://www.gstatic.com/firebasejs/10.12.2/firebase-app.js";
import { getAuth } from "https://www.gstatic.com/firebasejs/10.12.2/firebase-auth.js";
import { getFirestore } from "https://www.gstatic.com/firebasejs/10.12.2/firebase-firestore.js";

// Same project you already had wired up (pythonhindiicomments).
const firebaseConfig = {
  apiKey: "AIzaSyArrN7KvoQibwKPBsIM_pc0vSGNFxHWpmo",
  authDomain: "pythonhindiicomments.firebaseapp.com",
  projectId: "pythonhindiicomments",
  storageBucket: "pythonhindiicomments.firebasestorage.app",
  messagingSenderId: "262095240237",
  appId: "1:262095240237:web:7643e24bba9542b8d84ca4"
};

export const app = initializeApp(firebaseConfig);
export const auth = getAuth(app);
export const db = getFirestore(app);

// Helper used by comments.js / replies.js / likes.js to derive a stable
// per-article ID from the URL, same logic as your existing script so
// old like-counts under `post_likes/{postId}` remain valid.
export function getPostId() {
  return (
    window.location.pathname.replace(/\//g, "_").replace(/\.html$/, "") ||
    "home"
  );
}
