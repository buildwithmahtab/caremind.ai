"use client";

import { useCallback, useEffect, useState } from "react";
import { api } from "@/lib/api";
import type { CareTip, Patient } from "@/types/caremind";

export function useCareMindData() {
  const [patients, setPatients] = useState<Patient[]>([]);
  const [tips, setTips] = useState<CareTip[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const refresh = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const [patientRows, tipRows] = await Promise.all([
        api.patients.list(),
        api.careTips.list(),
      ]);
      setPatients(patientRows);
      setTips(tipRows);
    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : "Could not connect to the CareMind API."
      );
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    let cancelled = false;
    Promise.all([api.patients.list(), api.careTips.list()])
      .then(([patientRows, tipRows]) => {
        if (cancelled) return;
        setPatients(patientRows);
        setTips(tipRows);
        setError(null);
      })
      .catch((err: unknown) => {
        if (cancelled) return;
        setError(
          err instanceof Error
            ? err.message
            : "Could not connect to the CareMind API."
        );
      })
      .finally(() => {
        if (!cancelled) setLoading(false);
      });
    return () => {
      cancelled = true;
    };
  }, []);

  return { patients, tips, loading, error, refresh };
}
