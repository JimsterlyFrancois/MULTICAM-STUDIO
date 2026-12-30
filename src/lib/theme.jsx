import { useEffect, useState } from "react";
import { useTheme as useNextTheme } from "next-themes";

export function useTheme() {
  const { theme, setTheme, resolvedTheme } = useNextTheme();
  const [mounted, setMounted] = useState(false);

  useEffect(() => {
    setMounted(true);
  }, []);

  const preference = mounted ? theme || "system" : "dark";
  const current = mounted ? (preference === "system" ? resolvedTheme : preference) : "dark";

  return {
    theme: current || "dark",
    preference,
    setTheme,
    toggle: () => setTheme(current === "dark" ? "light" : "dark"),
  };
}