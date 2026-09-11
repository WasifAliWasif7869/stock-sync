"use client";

import { useEffect } from "react";

/**
 * Opens the browser print dialog once the standalone invoice page has rendered,
 * which is also how a PDF is produced (print → save as PDF).
 */
export function PrintTrigger() {
  useEffect(() => {
    const timer = setTimeout(() => window.print(), 350);
    return () => clearTimeout(timer);
  }, []);

  return null;
}
