// replies.js
// One-level replies only (a reply cannot itself be replied to — matches
// the "one-level Reply System" requirement). Same pattern as comments.js.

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

const REPLIES = "replies";
const MAX_LEN = 1000;

export function watchReplies(commentId, callback) {
  const q = query(
    collection(db, REPLIES),
    where("commentId", "==", commentId),
    orderBy("createdAt", "asc")
  );
  return onSnapshot(
    q,
    (snap) => {
      const items = [];
      snap.forEach((d) => items.push({ id: d.id, ...d.data() }));
      callback(items);
    },
    (err) => console.error("PH replies watch error:", err)
  );
}

export function addReply(commentId, postId, user, text) {
  const clean = text.trim().slice(0, MAX_LEN);
  if (!clean) return Promise.reject(new Error("empty"));
  return addDoc(collection(db, REPLIES), {
    commentId,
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

export function editReply(replyId, newText) {
  const clean = newText.trim().slice(0, MAX_LEN);
  if (!clean) return Promise.reject(new Error("empty"));
  return updateDoc(doc(db, REPLIES, replyId), {
    text: clean,
    edited: true,
    updatedAt: serverTimestamp()
  });
}

export function deleteReply(replyId) {
  return deleteDoc(doc(db, REPLIES, replyId));
}
