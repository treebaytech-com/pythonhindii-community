// ui.js
// This is the ONLY module Blogger's theme.xml loads directly. It imports
// every other module, so the theme footprint stays a single <script> tag.
//
// Behaviour required by spec:
//  - Reading articles/comments/replies needs NO login.
//  - Login popup fires only when the visitor clicks Comment / Reply / Like.
//  - Only the comment/reply owner sees Edit/Delete on their own items.

import { getPostId } from "./firebase-config.js";
import { requireLogin, watchAuth, getCurrentUser } from "./auth.js";
import { watchComments, addComment, editComment, deleteComment } from "./comments.js";
import { watchReplies, addReply, editReply, deleteReply } from "./replies.js";
import { hasLiked, toggleLike } from "./likes.js";
import { timeAgo, avatarHTML } from "./profile.js";

let postId = null;
let currentUser = null;
let modalEl = null;
let listEl = null;
let commentUnsub = null;
const replyUnsubs = {};

function el(tag, cls, html) {
  const e = document.createElement(tag);
  if (cls) e.className = cls;
  if (html !== undefined) e.innerHTML = html;
  return e;
}

function toDate(ts) {
  return ts && typeof ts.toDate === "function" ? ts.toDate() : null;
}

/* ---------- CSS (scoped additions, existing theme untouched) ---------- */

function injectCSS() {
  if (document.getElementById("ph-fc-css")) return;
  const style = document.createElement("style");
  style.id = "ph-fc-css";
  style.textContent = `
.ph-cbar{display:flex;align-items:center;gap:10px;background:#fff;border:1px solid #e5e7eb;border-radius:10px;padding:10px 16px;margin:24px 0;box-shadow:0 1px 4px rgba(0,0,0,.06)}
.ph-cbar-btn{display:inline-flex;align-items:center;gap:6px;border:1.5px solid #d1d5db;border-radius:8px;padding:7px 14px;font-size:13.5px;font-weight:600;color:#374151;background:#fff;cursor:pointer;white-space:nowrap;flex-shrink:0}
.ph-cbar-btn:hover{border-color:#FF4400;color:#FF4400;background:#fff8f5}
.ph-avatar-24{width:24px;height:24px;border-radius:50%;object-fit:cover;flex-shrink:0}
.ph-avatar-34{width:34px;height:34px;border-radius:50%;object-fit:cover;flex-shrink:0}
.ph-avatar-38{width:38px;height:38px;border-radius:50%;object-fit:cover;flex-shrink:0}
.ph-avatar-28{width:28px;height:28px;border-radius:50%;object-fit:cover;flex-shrink:0}
.ph-avatar-fallback{display:flex;align-items:center;justify-content:center;background:#d1fae5;color:#065f46;font-weight:700}
.ph-cbar-name{font-size:14px;font-weight:600;color:#1a1a1a;cursor:pointer}
.ph-cbar-right{margin-left:auto;display:flex;align-items:center;gap:10px}
.ph-like-btn{display:inline-flex;align-items:center;gap:5px;background:none;border:none;cursor:pointer;font-size:14px;color:#6b7280;padding:4px 6px;border-radius:6px}
.ph-like-btn:hover,.ph-like-btn.liked{color:#1B78E2;background:#eff6ff}
.ph-like-btn svg{width:18px;height:18px;fill:currentColor}
.ph-modal-overlay{position:fixed;inset:0;background:rgba(0,0,0,.45);z-index:9000;display:flex;align-items:flex-end;justify-content:center;opacity:0;transition:opacity .25s}
.ph-modal-overlay.open{opacity:1}
.ph-modal{background:#fff;width:100%;max-width:680px;border-radius:18px 18px 0 0;max-height:88vh;display:flex;flex-direction:column;transform:translateY(100%);transition:transform .3s cubic-bezier(.4,0,.2,1);overflow:hidden}
.ph-modal-overlay.open .ph-modal{transform:translateY(0)}
@media(min-width:700px){.ph-modal-overlay{align-items:center}.ph-modal{border-radius:16px;max-height:80vh}}
.ph-modal-head{display:flex;align-items:center;justify-content:space-between;padding:16px 20px 12px;border-bottom:1px solid #f0f0f0;flex-shrink:0}
.ph-modal-head h3{font-size:17px;font-weight:700;color:#1a1a1a;margin:0}
.ph-modal-close{background:#f3f4f6;border:none;border-radius:50%;width:32px;height:32px;display:flex;align-items:center;justify-content:center;cursor:pointer;font-size:18px;color:#374151;line-height:1}
.ph-modal-close:hover{background:#e5e7eb}
.ph-modal-body{overflow-y:auto;padding:16px 20px 24px;flex:1}
.ph-mform{display:flex;flex-direction:column;gap:10px;margin-bottom:24px}
.ph-mform textarea{width:100%;padding:11px 14px;border-radius:8px;border:1.5px solid #e5e7eb;font-size:14px;font-family:inherit;resize:vertical;color:#1a1a1a;background:#f9fafb;min-height:80px}
.ph-mform textarea:focus{outline:none;border-color:#FF4400;background:#fff}
.ph-mform-row{display:flex;align-items:center;gap:10px}
.ph-msubmit{padding:9px 24px;background:#FF4400;color:#fff;border:none;border-radius:8px;font-size:14px;font-weight:700;cursor:pointer;white-space:nowrap}
.ph-msubmit:hover{background:#e03a00}
.ph-msubmit:disabled{opacity:.55;cursor:not-allowed}
.ph-mstatus{font-size:13px;min-height:18px}
.ph-login-btn{display:inline-flex;align-items:center;gap:8px;padding:9px 18px;background:#fff;border:1.5px solid #d1d5db;border-radius:8px;font-size:14px;font-weight:600;color:#374151;cursor:pointer}
.ph-login-btn:hover{border-color:#4285F4;color:#4285F4}
.ph-cmt-item{padding:14px 0;border-bottom:1px solid #f3f4f6}
.ph-cmt-item:last-child{border-bottom:none}
.ph-cmt-row{display:flex;gap:12px;align-items:flex-start}
.ph-cmt-body{flex:1;min-width:0}
.ph-cmt-meta{display:flex;align-items:baseline;gap:8px;margin-bottom:4px;flex-wrap:wrap}
.ph-cmt-name{font-weight:700;font-size:14px;color:#1a1a1a}
.ph-cmt-date{font-size:12px;color:#9ca3af}
.ph-cmt-edited{font-size:11px;color:#c1c5cc;font-style:italic}
.ph-cmt-text{font-size:14px;color:#374151;line-height:1.65;word-break:break-word;white-space:pre-wrap}
.ph-cmt-actions{display:flex;align-items:center;gap:14px;margin-top:6px}
.ph-cmt-like,.ph-cmt-reply,.ph-cmt-edit,.ph-cmt-delete{background:none;border:none;cursor:pointer;display:inline-flex;align-items:center;gap:4px;color:#9ca3af;font-size:12px;padding:2px 4px}
.ph-cmt-like:hover,.ph-cmt-like.liked{color:#1B78E2}
.ph-cmt-like svg{width:13px;height:13px;fill:currentColor}
.ph-cmt-reply:hover,.ph-cmt-edit:hover{color:#FF4400}
.ph-cmt-delete:hover{color:#dc2626}
.ph-cmt-empty,.ph-cmt-loading{text-align:center;color:#9ca3af;font-size:14px;padding:30px 0}
.ph-replies{margin:10px 0 0 46px;display:flex;flex-direction:column;gap:12px}
.ph-reply-form{margin:10px 0 0 46px;display:flex;flex-direction:column;gap:8px}
.ph-reply-form textarea{width:100%;padding:9px 12px;border-radius:8px;border:1.5px solid #e5e7eb;font-size:13.5px;font-family:inherit;resize:vertical;min-height:60px}
.ph-edit-form{display:flex;flex-direction:column;gap:8px;margin-top:6px}
.ph-edit-form textarea{width:100%;padding:9px 12px;border-radius:8px;border:1.5px solid #e5e7eb;font-size:14px;font-family:inherit;resize:vertical}
.ph-edit-actions{display:flex;gap:8px}
.ph-btn-sm{padding:6px 14px;border-radius:6px;font-size:12.5px;font-weight:600;cursor:pointer;border:none}
.ph-btn-sm.primary{background:#FF4400;color:#fff}
.ph-btn-sm.ghost{background:#f3f4f6;color:#374151}
`;
  document.head.appendChild(style);
}

/* ---------- Comment bar (always visible, no auth required) ---------- */

function buildBar() {
  const box = document.getElementById("firebase-comments");
  if (!box) return;
  box.innerHTML = "";
  const bar = el("div", "ph-cbar");

  const cBtn = el(
    "button",
    "ph-cbar-btn",
    '<svg style="width:16px;height:16px;fill:none;stroke:currentColor;stroke-width:2;vertical-align:middle;" viewBox="0 0 24 24"><path d="M21 15a2 2 0 0 1-2 2H7l-4 4V5a2 2 0 0 1 2-2h14a2 2 0 0 1 2 2z"/></svg> Comment'
  );
  cBtn.onclick = openModal;

  const nm = el("span", "ph-cbar-name", "Loading…");
  nm.onclick = openModal;

  const right = el("div", "ph-cbar-right");
  const likeBtn = el(
    "button",
    "ph-like-btn",
    '<svg viewBox="0 0 24 24"><path d="M14 9V5a3 3 0 0 0-3-3l-4 9v11h11.28a2 2 0 0 0 2-1.7l1.38-9a2 2 0 0 0-2-2.3H14zM7 22H4a2 2 0 0 1-2-2v-7a2 2 0 0 1 2-2h3"/></svg><span>0</span>'
  );
  likeBtn.title = "Like this post";
  likeBtn.onclick = () => onLikeClick("post", postId, "post_likes", likeBtn);

  right.appendChild(likeBtn);
  bar.appendChild(cBtn);
  bar.appendChild(nm);
  bar.appendChild(right);
  box.appendChild(bar);

  refreshPostLikeUI(likeBtn);
  refreshCommentCount(nm);
}

async function refreshPostLikeUI(likeBtn) {
  const uid = currentUser ? currentUser.uid : null;
  const liked = uid ? await hasLiked("post", postId, uid) : false;
  likeBtn.classList.toggle("liked", liked);
}

function refreshCommentCount(nm) {
  watchComments(postId, (items) => {
    nm.textContent = `${items.length} Comment${items.length !== 1 ? "s" : ""}`;
  });
}

function onLikeClick(targetType, targetId, targetCollection, btn) {
  requireLogin(
    (user) => {
      toggleLike(targetType, targetId, user.uid, targetCollection).then((liked) => {
        btn.classList.toggle("liked", liked);
        const span = btn.querySelector("span");
        if (span) {
          const n = parseInt(span.textContent || "0", 10);
          span.textContent = String(liked ? n + 1 : Math.max(n - 1, 0));
        }
      });
    },
    () => alert("Sign-in failed. Please try again.")
  );
}

/* ---------- Modal (comment list + composer) ---------- */

function openModal() {
  if (!modalEl) buildModal();
  showModal();
}

function showModal() {
  modalEl.style.display = "flex";
  setTimeout(() => modalEl.classList.add("open"), 10);
  document.body.style.overflow = "hidden";
}

function closeModal() {
  modalEl.classList.remove("open");
  setTimeout(() => {
    modalEl.style.display = "none";
    document.body.style.overflow = "";
  }, 280);
}

function buildModal() {
  const overlay = el("div", "ph-modal-overlay");
  overlay.style.display = "none";
  overlay.onclick = (e) => { if (e.target === overlay) closeModal(); };

  const panel = el("div", "ph-modal");
  const head = el("div", "ph-modal-head");
  head.appendChild(el("h3", "", "Comments"));
  const xBtn = el("button", "ph-modal-close", "&times;");
  xBtn.onclick = closeModal;
  head.appendChild(xBtn);

  const body = el("div", "ph-modal-body");
  const form = buildComposer();
  listEl = el("div", "");
  body.appendChild(form);
  body.appendChild(listEl);

  panel.appendChild(head);
  panel.appendChild(body);
  overlay.appendChild(panel);
  document.body.appendChild(overlay);
  modalEl = overlay;

  if (!commentUnsub) {
    commentUnsub = watchComments(postId, renderComments);
  }
}

function buildComposer() {
  const form = el("div", "ph-mform");
  const textIn = document.createElement("textarea");
  textIn.placeholder = "Apna comment likhiye…";
  textIn.maxLength = 2000;

  const row = el("div", "ph-mform-row");
  const submitBtn = el("button", "ph-msubmit", "Post Comment");
  const status = el("p", "ph-mstatus", "");

  submitBtn.onclick = () => {
    const text = textIn.value.trim();
    if (!text) {
      status.style.color = "#e74c3c";
      status.textContent = "Comment likhiye!";
      return;
    }
    requireLogin(
      (user) => {
        submitBtn.disabled = true;
        submitBtn.textContent = "Posting…";
        addComment(postId, user, text)
          .then(() => {
            textIn.value = "";
            status.style.color = "#27ae60";
            status.textContent = "Comment posted!";
          })
          .catch(() => {
            status.style.color = "#e74c3c";
            status.textContent = "Error — please try again.";
          })
          .finally(() => {
            submitBtn.disabled = false;
            submitBtn.textContent = "Post Comment";
          });
      },
      () => {
        status.style.color = "#e74c3c";
        status.textContent = "Sign-in cancelled.";
      }
    );
  };

  row.appendChild(submitBtn);
  row.appendChild(status);
  form.appendChild(textIn);
  form.appendChild(row);
  return form;
}

function renderComments(items) {
  if (!listEl) return;
  listEl.innerHTML = "";
  if (items.length === 0) {
    listEl.innerHTML = '<p class="ph-cmt-empty">Be the first to comment!</p>';
    return;
  }
  items.forEach((c) => listEl.appendChild(renderCommentItem(c)));
}

function renderCommentItem(c) {
  const isOwner = currentUser && currentUser.uid === c.uid;
  const wrap = el("div", "ph-cmt-item");
  const row = el("div", "ph-cmt-row");
  row.innerHTML = avatarHTML(c.displayName, c.photoURL, "ph-avatar-38");

  const bodyEl = el("div", "ph-cmt-body");
  const meta = el("div", "ph-cmt-meta");
  meta.appendChild(el("span", "ph-cmt-name", escapeHTML(c.displayName || "PythonHindii User")));
  meta.appendChild(el("span", "ph-cmt-date", timeAgo(toDate(c.createdAt))));
  if (c.edited) meta.appendChild(el("span", "ph-cmt-edited", "(edited)"));
  bodyEl.appendChild(meta);

  const textEl = el("p", "ph-cmt-text", escapeHTML(c.text));
  bodyEl.appendChild(textEl);

  const actions = el("div", "ph-cmt-actions");

  const likeBtn = el(
    "button",
    "ph-cmt-like",
    `<svg viewBox="0 0 24 24"><path d="M14 9V5a3 3 0 0 0-3-3l-4 9v11h11.28a2 2 0 0 0 2-1.7l1.38-9a2 2 0 0 0-2-2.3H14zM7 22H4a2 2 0 0 1-2-2v-7a2 2 0 0 1 2-2h3"/></svg><span>${c.likeCount || 0}</span>`
  );
  likeBtn.onclick = () => onLikeClick("comment", c.id, "comments", likeBtn);
  if (currentUser) {
    hasLiked("comment", c.id, currentUser.uid).then((liked) => likeBtn.classList.toggle("liked", liked));
  }
  actions.appendChild(likeBtn);

  const replyBtn = el("button", "ph-cmt-reply", "Reply");
  actions.appendChild(replyBtn);

  if (isOwner) {
    const editBtn = el("button", "ph-cmt-edit", "Edit");
    const delBtn = el("button", "ph-cmt-delete", "Delete");
    editBtn.onclick = () => showEditForm(bodyEl, textEl, c, editComment);
    delBtn.onclick = () => {
      if (confirm("Delete this comment?")) deleteComment(c.id);
    };
    actions.appendChild(editBtn);
    actions.appendChild(delBtn);
  }

  bodyEl.appendChild(actions);

  const repliesHolder = el("div", "ph-replies");
  let replyFormShown = false;

  replyBtn.onclick = () => {
    if (replyFormShown) return;
    replyFormShown = true;
    const form = buildReplyForm(c.id, c.postId, () => (replyFormShown = false));
    wrap.insertBefore(form, repliesHolder);
  };

  row.appendChild(bodyEl);
  wrap.appendChild(row);
  wrap.appendChild(repliesHolder);

  if (replyUnsubs[c.id]) replyUnsubs[c.id]();
  replyUnsubs[c.id] = watchReplies(c.id, (replies) => renderReplies(repliesHolder, replies));

  return wrap;
}

function renderReplies(holder, replies) {
  holder.innerHTML = "";
  replies.forEach((r) => holder.appendChild(renderReplyItem(r)));
}

function renderReplyItem(r) {
  const isOwner = currentUser && currentUser.uid === r.uid;
  const row = el("div", "ph-cmt-row");
  row.innerHTML = avatarHTML(r.displayName, r.photoURL, "ph-avatar-28");

  const bodyEl = el("div", "ph-cmt-body");
  const meta = el("div", "ph-cmt-meta");
  meta.appendChild(el("span", "ph-cmt-name", escapeHTML(r.displayName || "PythonHindii User")));
  meta.appendChild(el("span", "ph-cmt-date", timeAgo(toDate(r.createdAt))));
  if (r.edited) meta.appendChild(el("span", "ph-cmt-edited", "(edited)"));
  bodyEl.appendChild(meta);

  const textEl = el("p", "ph-cmt-text", escapeHTML(r.text));
  bodyEl.appendChild(textEl);

  const actions = el("div", "ph-cmt-actions");
  const likeBtn = el(
    "button",
    "ph-cmt-like",
    `<svg viewBox="0 0 24 24"><path d="M14 9V5a3 3 0 0 0-3-3l-4 9v11h11.28a2 2 0 0 0 2-1.7l1.38-9a2 2 0 0 0-2-2.3H14zM7 22H4a2 2 0 0 1-2-2v-7a2 2 0 0 1 2-2h3"/></svg><span>${r.likeCount || 0}</span>`
  );
  likeBtn.onclick = () => onLikeClick("reply", r.id, "replies", likeBtn);
  if (currentUser) {
    hasLiked("reply", r.id, currentUser.uid).then((liked) => likeBtn.classList.toggle("liked", liked));
  }
  actions.appendChild(likeBtn);

  if (isOwner) {
    const editBtn = el("button", "ph-cmt-edit", "Edit");
    const delBtn = el("button", "ph-cmt-delete", "Delete");
    editBtn.onclick = () => showEditForm(bodyEl, textEl, r, editReply);
    delBtn.onclick = () => {
      if (confirm("Delete this reply?")) deleteReply(r.id);
    };
    actions.appendChild(editBtn);
    actions.appendChild(delBtn);
  }
  bodyEl.appendChild(actions);

  row.appendChild(bodyEl);
  return row;
}

function buildReplyForm(commentId, postIdForReply, onDone) {
  const form = el("div", "ph-reply-form");
  const textIn = document.createElement("textarea");
  textIn.placeholder = "Write a reply…";
  textIn.maxLength = 1000;

  const row = el("div", "ph-mform-row");
  const postBtn = el("button", "ph-btn-sm primary", "Reply");
  const cancelBtn = el("button", "ph-btn-sm ghost", "Cancel");

  postBtn.onclick = () => {
    const text = textIn.value.trim();
    if (!text) return;
    requireLogin((user) => {
      postBtn.disabled = true;
      addReply(commentId, postIdForReply, user, text).finally(() => {
        form.remove();
        onDone();
      });
    });
  };
  cancelBtn.onclick = () => {
    form.remove();
    onDone();
  };

  row.appendChild(postBtn);
  row.appendChild(cancelBtn);
  form.appendChild(textIn);
  form.appendChild(row);
  textIn.focus();
  return form;
}

function showEditForm(container, textEl, item, editFn) {
  const form = el("div", "ph-edit-form");
  const textIn = document.createElement("textarea");
  textIn.value = item.text;
  const actions = el("div", "ph-edit-actions");
  const saveBtn = el("button", "ph-btn-sm primary", "Save");
  const cancelBtn = el("button", "ph-btn-sm ghost", "Cancel");

  saveBtn.onclick = () => {
    const newText = textIn.value.trim();
    if (!newText) return;
    editFn(item.id, newText).then(() => form.remove());
  };
  cancelBtn.onclick = () => form.remove();

  actions.appendChild(saveBtn);
  actions.appendChild(cancelBtn);
  form.appendChild(textIn);
  form.appendChild(actions);
  container.insertBefore(form, textEl.nextSibling);
}

function escapeHTML(str) {
  const div = document.createElement("div");
  div.textContent = str || "";
  return div.innerHTML;
}

/* ---------- Boot ---------- */

function init() {
  const box = document.getElementById("firebase-comments");
  if (!box) return;
  injectCSS();
  postId = getPostId();

  watchAuth((user) => {
    currentUser = user;
    buildBar();
  });
}

if (document.readyState === "loading") {
  document.addEventListener("DOMContentLoaded", init);
} else {
  init();
}
