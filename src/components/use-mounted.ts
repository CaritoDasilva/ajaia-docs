"use client";
import { useEffect, useRef } from "react";

/** False once the component is gone, so a late answer does not pull the user back. */
export function useMounted() {
  const mounted = useRef(true);
  useEffect(() => {
    mounted.current = true;
    return () => {
      mounted.current = false;
    };
  }, []);
  return mounted;
}
