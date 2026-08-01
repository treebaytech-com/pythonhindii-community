// likes.js
// One like per user is enforced two ways:
//   1) Client: the like doc ID is deterministic (`${type}_${targetId}_${uid}`),
//      so a second "like" from the same user just toggles/deletes the same doc.
//   2) Server: Firestore Security Rules re-check that the doc ID matches
//      the auth'd uid before allowing create/delete (see firestore.rules).
//
// Works for posts, comments, and replies via the same functions.

import { db } from "./firebase-config.js";
import {
  doc,
  runTransaction,
  serverTimestamp,
  getDoc
} from "https://www.gstatic.com/firebasejs/10.12.2/firebase-firestore.js";

const LIKES = "likes";

function likeDocId(targetType, targetId, uid) {
  return `${targetType}_${targetId}_${uid}`;
}

export async function hasLiked(targetType, targetId, uid) {
  if (!uid) return false;
  const snap = await getDoc(doc(db, LIKES, likeDocId(targetType, targetId, uid)));
  return snap.exists();
}

/**
 * Toggles a like and keeps a denormalized `likeCount` field in sync on the
 * target document (comments/{id}, replies/{id}, or post_likes/{postId}).
 * Returns the new liked state (true/false).
 */
export async function toggleLike(targetType, targetId, uid, targetCollection) {
  const likeRef = doc(db, LIKES, likeDocId(targetType, targetId, uid));
  const targetRef = doc(db, targetCollection, targetId);

  return runTransaction(db, async (tx) => {
    const likeSnap = await tx.get(likeRef);
    const targetSnap = await tx.get(targetRef);
    const alreadyLiked = likeSnap.exists();
    const current = targetSnap.exists() ? targetSnap.data().likeCount || 0 : 0;

    if (alreadyLiked) {
      tx.delete(likeRef);
      tx.set(
        targetRef,
        { likeCount: Math.max(current - 1, 0) },
        { merge: true }
      );
      return false;
    }

    tx.set(likeRef, {
      uid,
      targetType,
      targetId,
      createdAt: serverTimestamp()
    });
    tx.set(targetRef, { likeCount: current + 1 }, { merge: true });
    return true;
  });
}
