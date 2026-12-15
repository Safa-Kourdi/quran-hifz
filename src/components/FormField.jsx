import { Box, Typography, TextField } from "@mui/material";

export default function FormField({ label, name, ...props }) {
  return (
    <Box sx={{ mb: 2.5 }}>
      <Typography
        component="label"
        htmlFor={name}
        sx={{ display: "block", mb: 0.75, fontWeight: 600, fontSize: 14 }}
      >
        {label}
      </Typography>
      <TextField id={name} name={name} fullWidth required {...props} />
    </Box>
  );
}
