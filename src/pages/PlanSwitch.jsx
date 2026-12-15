import { useEffect, useState } from "react";
import { useNavigate } from "react-router-dom";
import { collection, query, where, onSnapshot } from "firebase/firestore";
import {
  Box,
  Typography,
  Paper,
  Button,
  CircularProgress,
} from "@mui/material";
import GroupsIcon from "@mui/icons-material/Groups";
import { db } from "../firebase";
import { useAuth } from "../context/AuthContext";
import PageHeader from "../components/PageHeader";
import WirdPlan from "./WirdPlan";

export default function PlanSwitch() {
  const { user } = useAuth();
  const navigate = useNavigate();
  const [inHalaqa, setInHalaqa] = useState(null);

  useEffect(() => {
    return onSnapshot(
      query(
        collection(db, "halaqat"),
        where("studentIds", "array-contains", user.uid),
      ),
      (s) => setInHalaqa(!s.empty),
      () => setInHalaqa(false),
    );
  }, [user.uid]);

  if (inHalaqa === null) {
    return (
      <Box sx={{ display: "flex", justifyContent: "center", mt: 8 }}>
        <CircularProgress />
      </Box>
    );
  }

  if (inHalaqa) return <WirdPlan />;

  return (
    <Box sx={{ width: "100%" }}>
      <PageHeader title="خطة الحفظ" />
      <Paper sx={{ p: 5, textAlign: "center" }} elevation={2}>
        <GroupsIcon color="primary" sx={{ fontSize: 56, mb: 1 }} />
        <Typography variant="h6" sx={{ fontWeight: 700, mb: 1 }}>
          انضم إلى حلقة لتبدأ رحلة الحفظ
        </Typography>
        <Typography sx={{ color: "text.secondary", mb: 3 }}>
          الحفظ في المنصة يتم عن طريق معلّم يحدد لك الورد ويستمع إلى تسميعك.
        </Typography>
        <Box
          sx={{
            display: "flex",
            gap: 1.5,
            justifyContent: "center",
            flexWrap: "wrap",
          }}
        >
          <Button variant="contained" onClick={() => navigate("/find-halaqa")}>
            تصفّح الحلقات المتاحة
          </Button>
          <Button variant="outlined" onClick={() => navigate("/my-halaqa")}>
            لدي كود حلقة
          </Button>
        </Box>
      </Paper>
    </Box>
  );
}
