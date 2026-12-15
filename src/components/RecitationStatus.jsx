import { Chip } from "@mui/material";

const MAP = {
  pending: { label: "بانتظار المعلّم", color: "warning" },
  accepted: { label: "مقبول", color: "success" },
  rejected: { label: "غير مقبول", color: "error" },
  reviewed: { label: "تم التقييم", color: "success" },
};

export default function RecitationStatus({ status }) {
  const s = MAP[status] || MAP.pending;
  return <Chip size="small" color={s.color} label={s.label} />;
}
