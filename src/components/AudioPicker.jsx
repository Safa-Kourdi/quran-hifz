import { useEffect, useState } from "react";
import {
  Box,
  Typography,
  Button,
  ToggleButton,
  ToggleButtonGroup,
} from "@mui/material";
import MicIcon from "@mui/icons-material/Mic";
import UploadFileIcon from "@mui/icons-material/UploadFile";
import ReplayIcon from "@mui/icons-material/Replay";
import Recorder from "./Recorder";

const MAX_MB = 20;

export default function AudioPicker({
  value,
  onChange,
  error,
  label = "الصوت",
}) {
  const [mode, setMode] = useState("record");
  const [localError, setLocalError] = useState("");
  const [previewUrl, setPreviewUrl] = useState("");

  useEffect(() => {
    if (!value || mode !== "upload") {
      setPreviewUrl("");
      return;
    }
    const url = URL.createObjectURL(value);
    setPreviewUrl(url);
    return () => URL.revokeObjectURL(url);
  }, [value, mode]);

  const switchMode = (m) => {
    setMode(m);
    setLocalError("");
    onChange(null);
  };

  const handleFile = (e) => {
    const file = e.target.files?.[0];
    e.target.value = "";
    if (!file) return;
    if (!file.type.startsWith("audio/")) {
      setLocalError("الملف المختار ليس ملفًا صوتيًا.");
      return;
    }
    if (file.size > MAX_MB * 1024 * 1024) {
      setLocalError("حجم الملف أكبر من " + MAX_MB + " ميغابايت.");
      return;
    }
    setLocalError("");
    onChange(file);
  };

  const shownError = error || localError;

  return (
    <Box sx={{ mb: 3 }}>
      <Typography sx={{ mb: 0.75, fontWeight: 600, fontSize: 14 }}>
        {label}
      </Typography>

      <ToggleButtonGroup
        exclusive
        fullWidth
        size="small"
        color="primary"
        value={mode}
        onChange={(_, v) => v && switchMode(v)}
        sx={{ mb: 1.5 }}
      >
        <ToggleButton value="record" sx={{ gap: 1 }}>
          <MicIcon fontSize="small" />
          تسجيل صوتي
        </ToggleButton>
        <ToggleButton value="upload" sx={{ gap: 1 }}>
          <UploadFileIcon fontSize="small" />
          رفع ملف
        </ToggleButton>
      </ToggleButtonGroup>

      {mode === "record" ? (
        <Recorder
          blob={value}
          onChange={onChange}
          error={shownError}
          label=""
        />
      ) : (
        <>
          <Box
            sx={{
              p: 2,
              borderRadius: 2,
              border: "1px solid",
              borderColor: shownError ? "error.main" : "divider",
            }}
          >
            {!value ? (
              <Button
                component="label"
                variant="outlined"
                startIcon={<UploadFileIcon />}
              >
                اختيار ملف صوتي
                <input
                  hidden
                  type="file"
                  accept="audio/*"
                  onChange={handleFile}
                />
              </Button>
            ) : (
              <Box
                sx={{
                  display: "flex",
                  alignItems: "center",
                  gap: 2,
                  flexWrap: "wrap",
                }}
              >
                <Box sx={{ flexGrow: 1, minWidth: 220 }}>
                  <Typography
                    sx={{
                      fontSize: 13,
                      color: "text.secondary",
                      mb: 0.5,
                      direction: "ltr",
                      textAlign: "right",
                    }}
                  >
                    {value.name}
                  </Typography>
                  <audio controls src={previewUrl} style={{ width: "100%" }} />
                </Box>
                <Button
                  component="label"
                  color="inherit"
                  startIcon={<ReplayIcon />}
                >
                  تغيير الملف
                  <input
                    hidden
                    type="file"
                    accept="audio/*"
                    onChange={handleFile}
                  />
                </Button>
              </Box>
            )}
          </Box>

          {shownError && (
            <Typography
              sx={{ color: "error.main", fontSize: 13, mt: 0.5, mx: 1.75 }}
            >
              {shownError}
            </Typography>
          )}
        </>
      )}
    </Box>
  );
}
