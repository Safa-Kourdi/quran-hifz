import {
  addDoc,
  collection,
  serverTimestamp,
  writeBatch,
  doc,
} from "firebase/firestore";
import { db } from "../firebase";

const build = (userId, { title, body = "", link = "/" }) => ({
  userId,
  title,
  body,
  link,
  read: false,
  createdAt: serverTimestamp(),
});

export const notify = async (userId, payload) => {
  if (!userId) return;
  try {
    await addDoc(collection(db, "notifications"), build(userId, payload));
  } catch (err) {}
};

export const notifyMany = async (userIds, payload) => {
  const ids = [...new Set((userIds || []).filter(Boolean))];
  if (ids.length === 0) return;
  try {
    for (let i = 0; i < ids.length; i += 400) {
      const batch = writeBatch(db);
      ids.slice(i, i + 400).forEach((id) => {
        batch.set(doc(collection(db, "notifications")), build(id, payload));
      });
      await batch.commit();
    }
  } catch (err) {}
};
