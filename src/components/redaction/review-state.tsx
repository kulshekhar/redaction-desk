import {
  createContext,
  useCallback,
  useContext,
  useMemo,
  useRef,
  useState,
  type ReactNode,
} from "react";

import type { Decision } from "@/lib/redaction";

export type { Decision };

interface ReviewState {
  /** Reference shown in Compare outputs. On at first so the opening example shows its outcome. */
  revealCompare: boolean;
  setRevealCompare: (value: boolean) => void;
  /** Reference shown in Review disagreements. Off until the reviewer asks for it. */
  revealReview: boolean;
  setRevealReview: (value: boolean) => void;
  /** Human decisions, keyed by case id then by reviewed interval. */
  decisions: Record<string, Record<string, Decision>>;
  decide: (caseId: string, key: string, decision: Decision | null) => void;
  resetCase: (caseId: string) => void;
  tourStep: number | null;
  startTour: () => void;
  setTourStep: (step: number) => void;
  exitTour: () => void;
  /** Index of the blind "Try it yourself" case, or null. */
  challenge: number | null;
  startChallenge: (index: number) => void;
  exitChallenge: () => void;
  /** Blind rounds whose reference the reviewer has revealed after deciding. */
  completedChallenges: number[];
  completeChallenge: (index: number) => void;
}

const ReviewStateContext = createContext<ReviewState | null>(null);

export function ReviewStateProvider({ children }: { children: ReactNode }) {
  const [revealCompare, setRevealCompare] = useState(true);
  const [revealReview, setRevealReview] = useState(false);
  const [decisions, setDecisions] = useState<Record<string, Record<string, Decision>>>({});
  const [tourStep, setTourStep] = useState<number | null>(null);
  const [challenge, setChallenge] = useState<number | null>(null);
  const revealBeforeTour = useRef(true);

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
    revealBeforeTour.current = revealCompare;
    setRevealCompare(true);
    setChallenge(null);
    setTourStep(0);
  }, [revealCompare]);

  const exitTour = useCallback(() => {
    setRevealCompare(revealBeforeTour.current);
    setTourStep(null);
  }, []);

  const startChallenge = useCallback(
    (index: number) => {
      if (tourStep !== null) setRevealCompare(revealBeforeTour.current);
      setTourStep(null);
      setRevealReview(false);
      setChallenge(index);
    },
    [tourStep],
  );

  const exitChallenge = useCallback(() => setChallenge(null), []);
  const [completedChallenges, setCompleted] = useState<number[]>([]);
  const completeChallenge = useCallback((index: number) => {
    setCompleted((prev) => (prev.includes(index) ? prev : [...prev, index]));
  }, []);

  const value = useMemo<ReviewState>(
    () => ({
      revealCompare,
      setRevealCompare,
      revealReview,
      setRevealReview,
      decisions,
      decide,
      resetCase,
      tourStep,
      startTour,
      setTourStep,
      exitTour,
      challenge,
      startChallenge,
      exitChallenge,
      completedChallenges,
      completeChallenge,
    }),
    [
      revealCompare,
      revealReview,
      decisions,
      decide,
      resetCase,
      tourStep,
      startTour,
      exitTour,
      challenge,
      startChallenge,
      exitChallenge,
      completedChallenges,
      completeChallenge,
    ],
  );

  return <ReviewStateContext.Provider value={value}>{children}</ReviewStateContext.Provider>;
}

export function useReviewState(): ReviewState {
  const ctx = useContext(ReviewStateContext);
  if (!ctx) throw new Error("useReviewState must be used inside ReviewStateProvider");
  return ctx;
}
