import {
  createContext,
  useCallback,
  useContext,
  useMemo,
  useRef,
  useState,
  type ReactNode,
} from "react";

export type Decision = "redact" | "keep";

interface ReviewState {
  /** Whether reference annotations and outcomes are shown. */
  reveal: boolean;
  setReveal: (value: boolean) => void;
  /** Human decisions, keyed by case id then by disputed interval. */
  decisions: Record<string, Record<string, Decision>>;
  decide: (caseId: string, key: string, decision: Decision | null) => void;
  resetCase: (caseId: string) => void;
  tourStep: number | null;
  startTour: () => void;
  setTourStep: (step: number) => void;
  exitTour: () => void;
}

const ReviewStateContext = createContext<ReviewState | null>(null);

export function ReviewStateProvider({ children }: { children: ReactNode }) {
  const [reveal, setReveal] = useState(false);
  const [decisions, setDecisions] = useState<Record<string, Record<string, Decision>>>({});
  const [tourStep, setTourStep] = useState<number | null>(null);
  const revealBeforeTour = useRef(false);

  const decide = useCallback((caseId: string, key: string, decision: Decision | null) => {
    setDecisions((prev) => {
      const forCase = { ...(prev[caseId] ?? {}) };
      if (decision === null) delete forCase[key];
      else forCase[key] = decision;
      return { ...prev, [caseId]: forCase };
    });
  }, []);

  const resetCase = useCallback((caseId: string) => {
    setDecisions((prev) => ({ ...prev, [caseId]: {} }));
  }, []);

  const startTour = useCallback(() => {
    revealBeforeTour.current = reveal;
    setReveal(true);
    setTourStep(0);
  }, [reveal]);

  const exitTour = useCallback(() => {
    setReveal(revealBeforeTour.current);
    setTourStep(null);
  }, []);

  const value = useMemo<ReviewState>(
    () => ({
      reveal,
      setReveal,
      decisions,
      decide,
      resetCase,
      tourStep,
      startTour,
      setTourStep,
      exitTour,
    }),
    [reveal, decisions, decide, resetCase, tourStep, startTour, exitTour],
  );

  return <ReviewStateContext.Provider value={value}>{children}</ReviewStateContext.Provider>;
}

export function useReviewState(): ReviewState {
  const ctx = useContext(ReviewStateContext);
  if (!ctx) throw new Error("useReviewState must be used inside ReviewStateProvider");
  return ctx;
}
