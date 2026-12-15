import {
  collection,
  query,
  where,
  getDocs,
  writeBatch,
  doc,
  arrayRemove,
} from "firebase/firestore";
import { db } from "../firebase";

const CHUNK = 400;
const SIMPLE = [
  "announcements",
  "applications",
  "assignments",
  "assignmentSubmissions",
];

const commit = async (ops) => {
  for (let i = 0; i < ops.length; i += CHUNK) {
    const batch = writeBatch(db);
    ops.slice(i, i + CHUNK).forEach((op) => {
      if (op.kind === "delete") batch.delete(op.ref);
      else batch.update(op.ref, op.data);
    });
    await batch.commit();
  }
};

export const deleteHalaqaCascade = async (halaqaId) => {
  const ops = [];

  for (const name of SIMPLE) {
    const snap = await getDocs(
      query(collection(db, name), where("halaqaId", "==", halaqaId)),
    );
    snap.docs.forEach((d) => ops.push({ kind: "delete", ref: d.ref }));
  }

  const pending = await getDocs(
    query(
      collection(db, "recitations"),
      where("halaqaId", "==", halaqaId),
      where("status", "==", "pending"),
    ),
  );
  pending.docs.forEach((d) => ops.push({ kind: "delete", ref: d.ref }));

  const wirds = await getDocs(
    query(
      collection(db, "wirds"),
      where("halaqaId", "==", halaqaId),
      where("status", "==", "active"),
    ),
  );
  wirds.docs.forEach((d) =>
    ops.push({ kind: "update", ref: d.ref, data: { status: "cancelled" } }),
  );

  ops.push({ kind: "delete", ref: doc(db, "halaqat", halaqaId) });
  await commit(ops);
};

export const removeStudentFromHalaqa = async (halaqaId, studentId) => {
  const ops = [];

  const wirds = await getDocs(
    query(
      collection(db, "wirds"),
      where("studentId", "==", studentId),
      where("halaqaId", "==", halaqaId),
      where("status", "==", "active"),
    ),
  );
  wirds.docs.forEach((d) =>
    ops.push({ kind: "update", ref: d.ref, data: { status: "cancelled" } }),
  );

  const pending = await getDocs(
    query(
      collection(db, "recitations"),
      where("studentId", "==", studentId),
      where("halaqaId", "==", halaqaId),
      where("status", "==", "pending"),
    ),
  );
  pending.docs.forEach((d) => ops.push({ kind: "delete", ref: d.ref }));

  const apps = await getDocs(
    query(
      collection(db, "applications"),
      where("studentId", "==", studentId),
      where("halaqaId", "==", halaqaId),
    ),
  );
  apps.docs.forEach((d) => ops.push({ kind: "delete", ref: d.ref }));

  ops.push({
    kind: "update",
    ref: doc(db, "halaqat", halaqaId),
    data: { studentIds: arrayRemove(studentId) },
  });

  await commit(ops);
};
