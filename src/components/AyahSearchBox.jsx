import { useMemo, useState } from "react";
import { Autocomplete, TextField, Box, Typography } from "@mui/material";
import { normalizeArabic, toWesternDigits } from "../utils/arabic";

const ar = (n) => Number(n).toLocaleString("ar-EG");

export default function AyahSearchBox({ ayahs, onPick }) {
  const [input, setInput] = useState("");

  const indexed = useMemo(
    () =>
      ayahs.map((a) => ({
        n: a.numberInSurah,
        text: a.text,
        norm: normalizeArabic(a.text),
      })),
    [ayahs],
  );

  const filterOptions = (options, { inputValue }) => {
    const raw = toWesternDigits(inputValue).trim();
    if (!raw) return [];

    if (/^\d+$/.test(raw)) {
      const exact = Number(raw);
      return options
        .filter((o) => String(o.n).startsWith(raw))
        .sort((a, b) => Number(b.n === exact) - Number(a.n === exact))
        .slice(0, 20);
    }

    const q = normalizeArabic(raw);
    if (!q) return [];
    return options.filter((o) => o.norm.includes(q)).slice(0, 20);
  };

  return (
    <Autocomplete
      size="small"
      options={indexed}
      value={null}
      inputValue={input}
      filterOptions={filterOptions}
      getOptionLabel={(o) => String(o.n)}
      isOptionEqualToValue={(a, b) => a.n === b.n}
      noOptionsText="لا توجد آية مطابقة"
      blurOnSelect
      onInputChange={(_, value, reason) => {
        if (reason !== "reset") setInput(value);
      }}
      onChange={(_, option) => {
        if (option) {
          onPick(option.n);
          setInput("");
        }
      }}
      sx={{ width: { xs: "100%", sm: 300 } }}
      renderInput={(params) => (
        <TextField {...params} placeholder="ابحث عن آية: رقمها أو كلمة منها" />
      )}
      renderOption={(props, o) => {
        const { key, ...rest } = props;
        return (
          <li key={key} {...rest}>
            <Box
              sx={{
                display: "flex",
                alignItems: "center",
                gap: 1.5,
                width: "100%",
              }}
            >
              <Box
                sx={{
                  minWidth: 32,
                  height: 32,
                  borderRadius: "50%",
                  flexShrink: 0,
                  border: "2px solid",
                  borderColor: "primary.light",
                  color: "primary.main",
                  display: "flex",
                  alignItems: "center",
                  justifyContent: "center",
                  fontSize: 13,
                  fontWeight: 700,
                }}
              >
                {ar(o.n)}
              </Box>
              <Typography
                noWrap
                sx={{
                  minWidth: 0,
                  fontFamily: '"Amiri Quran", serif',
                  fontSize: 18,
                }}
              >
                {o.text}
              </Typography>
            </Box>
          </li>
        );
      }}
    />
  );
}
