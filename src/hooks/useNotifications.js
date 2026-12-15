import { useCallback, useEffect, useRef, useState } from "react";
import {
  collection,
  query,
  where,
  onSnapshot,
  doc,
  updateDoc,
  deleteDoc,
  writeBatch,
} from "firebase/firestore";
import { db } from "../firebase";

const millis = (n) => n.createdAt?.toMillis?.() ?? Date.now();

export default function useNotifications(uid) {
  const [items, setItems] = useState([]);
  const first = useRef(true);

  useEffect(() => {
    if (!uid) return;
    first.current = true;
    return onSnapshot(
      query(collection(db, "notifications"), where("userId", "==", uid)),
      (snap) => {
        const list = snap.docs
          .map((d) => ({ id: d.id, ...d.data() }))
          .sort((a, b) => millis(b) - millis(a))
          .slice(0, 100);
        setItems(list);

        if (
          !first.current &&
          typeof Notification !== "undefined" &&
          Notification.permission === "granted" &&
          document.hidden
        ) {
          snap.docChanges().forEach((ch) => {
            if (ch.type === "added" && !ch.doc.metadata.hasPendingWrites) {
              const n = ch.doc.data();
              new Notification(n.title, { body: n.body });
            }
          });
        }
        first.current = false;
      },
      () => {},
    );
  }, [uid]);

  const markRead = useCallback((id) => {
    updateDoc(doc(db, "notifications", id), { read: true }).catch(() => {});
  }, []);

  const remove = useCallback((id) => {
    deleteDoc(doc(db, "notifications", id)).catch(() => {});
  }, []);

  const markAllRead = useCallback(async () => {
    const unread = items.filter((n) => !n.read);
    if (unread.length === 0) return;
    try {
      const batch = writeBatch(db);
      unread.forEach((n) =>
        batch.update(doc(db, "notifications", n.id), { read: true }),
      );
      await batch.commit();
    } catch (err) {}
  }, [items]);

  const unread = items.filter((n) => !n.read).length;

  return { items, unread, markRead, markAllRead, remove };
}
