"use client";

import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useId,
  useMemo,
  useState,
  type ReactNode,
} from "react";
import { ChevronDown } from "lucide-react";
import InfoTip from "@/components/InfoTip";
import {
  DEFAULT_MEASURE,
  isMeasure,
  MEASURE_STORAGE_KEY,
  measureLabel,
  type Measure,
} from "@/lib/measure";

type MeasureContextValue = {
  measure: Measure;
  setMeasure: (measure: Measure) => void;
};

const MeasureContext = createContext<MeasureContextValue | null>(null);

export function MeasureProvider({ children }: { children: ReactNode }) {
  const [measure, setMeasureState] = useState<Measure>(DEFAULT_MEASURE);

  useEffect(() => {
    try {
      const stored = window.sessionStorage.getItem(MEASURE_STORAGE_KEY);
      if (isMeasure(stored)) setMeasureState(stored);
    } catch {}
  }, []);

  const setMeasure = useCallback((next: Measure) => {
    if (!isMeasure(next)) return;
    setMeasureState(next);
    try {
      window.sessionStorage.setItem(MEASURE_STORAGE_KEY, next);
    } catch {}
  }, []);

  const value = useMemo(() => ({ measure, setMeasure }), [measure, setMeasure]);
  return (
    <MeasureContext.Provider value={value}>{children}</MeasureContext.Provider>
  );
}

export function useMeasure(): MeasureContextValue {
  const context = useContext(MeasureContext);
  if (!context)
    throw new Error("useMeasure must be used inside MeasureProvider");
  return context;
}

export function MeasureSwitcher({ compact = false }: { compact?: boolean }) {
  const { measure, setMeasure } = useMeasure();
  const id = useId();

  return (
    <div
      className={`measure-switch${compact ? " measure-switch-compact" : ""}`}
    >
      <label
        className={`measure-label${compact ? " sr-only" : ""}`}
        htmlFor={id}
      >
        Measure
      </label>
      <span className="select-wrap measure-select-wrap">
        <select
          id={id}
          className="select measure-select"
          value={measure}
          onChange={(event) => setMeasure(event.target.value as Measure)}
        >
          <option value="average">{measureLabel("average")}</option>
          <option value="median">{measureLabel("median")}</option>
        </select>
        <ChevronDown size={15} strokeWidth={2} aria-hidden="true" />
      </span>
      <InfoTip label="About the Measure setting">
        The median is the middle result when all results are sorted from lowest
        to highest.
      </InfoTip>
    </div>
  );
}
