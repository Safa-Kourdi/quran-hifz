import { useEffect, useMemo, useState } from "react";
import { useNavigate } from "react-router-dom";
import dayjs from "dayjs";
import { collection, query, where, onSnapshot } from "firebase/firestore";
import { Box, Typography, Paper, Chip, CircularProgress } from "@mui/material";
import { db } from "../firebase";
import { useAuth } from "../context/AuthContext";
import { useSnackbar } from "../context/SnackbarContext";
import PageHeader from "../components/PageHeader";

const ar = (n) => Number(n).toLocaleString("ar-EG");
const MAX_LEVEL = 6;

export default function Memorized() {
  const { user } = useAuth();
  const { showSnackbar } = useSnackbar();
  const navigate = useNavigate();
  const [items, setItems] = useState([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    const q = query(collection(db, "progress"), where("studentId", "==", user.uid));
    return onSnapshot(
      q,
      (snap) => {
        setItems(snap.docs.map((d) => ({ id: d.id, ...d.data() })));
        setLoading(false);
      },
      () => {
        showSnackbar("تعذّر تحميل المحفوظات.", "error");
        setLoading(false);
      }
    );
  }, [user.uid]);

  const { groups, total } = useMemo(() => {
    const map = new Map();
    items.forEach((p) => {
      if (!map.has(p.surah)) map.set(p.surah, { surah: p.surah, name: p.surahName, segments: [] });
      map.get(p.surah).segments.push(p);
    });
    const groups = [...map.values()].sort((a, b) => a.surah - b.surah);
    groups.forEach((g) => {
      g.segments.sort((a, b) => a.fromAyah - b.fromAyah);
      g.ayahs = g.segments.reduce((s, p) => s + p.toAyah - p.fromAyah + 1, 0);
    });
    return { groups, total: groups.reduce((s, g) => s + g.ayahs, 0) };
  }, [items]);

  if (loading) {
    return (
      <Box sx={{ display: "flex", justifyContent: "center", mt: 8 }}>
        <CircularProgress />
      </Box>
    );
  }

  const now = Date.now();

  return (
    <Box sx={{ width: "100%" }}>
      <Typography variant="h5" sx={{ fontWeight: 500, mb:2 }}>
        <PageHeader title="محفوظاتي"/>
      </Typography>
      <Typography sx={{ color: "text.secondary", mb: 3 }}>
        مجموع ما حفظته: {ar(total)} آية في {ar(groups.length)} سورة
      </Typography>

      {groups.length === 0 && (
        <Paper sx={{ p: 5, textAlign: "center" }} elevation={2}>
          <Typography sx={{ color: "text.secondary" }}>
            لا توجد محفوظات بعد، ابدأ بخطة الحفظ لتظهر هنا.
          </Typography>
        </Paper>
      )}

      {groups.map((g) => (
        <Paper key={g.surah} sx={{ p: 3, mb: 2 }} elevation={2}>
          <Box
            sx={{
              display: "flex",
              justifyContent: "space-between",
              alignItems: "center",
              flexWrap: "wrap",
              gap: 1,
              mb: 2,
            }}
          >
            <Typography
              sx={{ fontFamily: '"Amiri Quran", serif', fontSize: 26 }}
            >
              {g.name}
            </Typography>
            <Chip
              color="primary"
              size="small"
              label={ar(g.ayahs) + " آية"}
            />{" "}
          </Box>

          <Box sx={{ display: "flex", flexDirection: "column", gap: 1 }}>
            {g.segments.map((p) => {
              const level = p.level ?? 0;
              const due = p.nextReview && p.nextReview.toMillis() <= now;
              return (
                <Box
                  key={p.id}
                  onClick={() =>
                    navigate("/quran/" + p.surah + "?ayah=" + p.fromAyah)
                  }
                  sx={{
                    display: "flex",
                    justifyContent: "space-between",
                    alignItems: "center",
                    flexWrap: "wrap",
                    gap: 1,
                    p: 1.5,
                    borderRadius: 2,
                    cursor: "pointer",
                    border: "1px solid",
                    borderColor: "divider",
                    "&:hover": { bgcolor: "action.hover" },
                  }}
                >
                  <Typography sx={{ fontWeight: 600 }}>
                    الآيات {ar(p.fromAyah)} - {ar(p.toAyah)}
                  </Typography>
                  <Box
                    sx={{
                      display: "flex",
                      gap: 1,
                      alignItems: "center",
                      flexWrap: "wrap",
                    }}
                  >
                    <Chip
                      size="small"
                      color={level >= MAX_LEVEL ? "success" : "default"}
                      label={
                        level >= MAX_LEVEL ? "متقن" : "المستوى " + ar(level)
                      }
                    />
                    {due ? (
                      <Chip
                        size="small"
                        color="warning"
                        label="المراجعة مستحقة"
                      />
                    ) : (
                      p.nextReview && (
                        <Typography
                          sx={{ fontSize: 13, color: "text.secondary" }}
                        >
                          المراجعة:{" "}
                          {dayjs(p.nextReview.toDate()).format("YYYY/MM/DD")}
                        </Typography>
                      )
                    )}
                  </Box>
                </Box>
              );
            })}
          </Box>
        </Paper>
      ))}
    </Box>
  );
}