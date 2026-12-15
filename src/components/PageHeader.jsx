import { Box, Typography, Button } from "@mui/material";
import ArrowForwardIcon from "@mui/icons-material/ArrowForward";
import { useNavigate, useLocation } from "react-router-dom";

export default function PageHeader({ title, subtitle, actions }) {
  const navigate = useNavigate();
  const { key } = useLocation();

  const goBack = () => {
    if (key !== "default") navigate(-1);
    else navigate("/");
  };

  return (
    <Box sx={{ mb: 3 }}>
      <Box
        sx={{
          display: "flex",
          alignItems: "center",
          justifyContent: "space-between",
          flexWrap: "wrap",
          gap: 2,
        }}
      >
        <Typography variant="h5" sx={{ fontWeight: 500 }}>
          {title}
        </Typography>

        <Box sx={{ display: "flex", alignItems: "center", gap: 1.5 }}>
          {actions}
          <Button
            color="inherit"
            startIcon={<ArrowForwardIcon />}
            onClick={goBack}
            sx={{ color: "black" }}
          >
            رجوع
          </Button>
        </Box>
      </Box>

      {subtitle && (
        <Typography sx={{ color: "text.secondary", mt: 0.5 }}>
          {subtitle}
        </Typography>
      )}
    </Box>
  );
}
