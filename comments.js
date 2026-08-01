// comments.js
// One collection for ALL articles: "comments", each doc tagged with postId.
// (Scales far better than the old comments_<postId> per-article collections,
// and lets a future "recent comments" or moderation panel query across posts.)

import { db } from "./firebase-config.js";
import {
  collection,
  addDoc,
  updateDoc,
  deleteDoc,
  doc,
  query,
  where,
  orderBy,
  onSnapshot,
  serverTimestamp
} from "https://www.gstatic.com/firebasejs/10.12.2/firebase-firestore.js";

const COMMENTS = "comments";
const MAX_LEN = 2000;

export function watchComments(postId, callback) {
  const q = query(
    collection(db, COMMENTS),
    where("postId", "==", postId),
    orderBy("createdAt", "desc")
  );
  return onSnapshot(
    q,
    (snap) => {
      const items = [];
      snap.forEach((d) => items.push({ id: d.id, ...d.data() }));
      callback(items);
    },
    (err) => console.error("PH comments watch error:", err)
  );
}

export function addComment(postId, user, text) {
  const clean = text.trim().slice(0, MAX_LEN);
  if (!clean) return Promise.reject(new Error("empty"));
  return addDoc(collection(db, COMMENTS), {
    postId,
    uid: user.uid,
    displayName: user.displayName || "PythonHindii User",
    photoURL: user.photoURL || "",
    text: clean,
    likeCount: 0,
    edited: false,
    createdAt: serverTimestamp(),
    updatedAt: serverTimestamp()
  });
}

export function editComment(commentId, newText) {
  const clean = newText.trim().slice(0, MAX_LEN);
  if (!clean) return Promise.reject(new Error("empty"));
  return updateDoc(doc(db, COMMENTS, commentId), {
    text: clean,
    edited: true,
    updatedAt: serverTimestamp()
  });
}

export function deleteComment(commentId) {
  return deleteDoc(doc(db, COMMENTS, commentId));
}
