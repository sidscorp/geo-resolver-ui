import { useState, useCallback, useRef } from "react";
import { resolveStream } from "../lib/api";
import type { StepInfo, ResolveResult } from "../lib/api";

export interface ResolveState {
  steps: StepInfo[];
  isLoading: boolean;
  error: string | null;
}

export function useResolve(onResult: (result: ResolveResult) => void) {
  const [state, setState] = useState<ResolveState>({
    steps: [],
    isLoading: false,
    error: null,
  });

  const abortRef = useRef<AbortController | null>(null);

  const resolve = useCallback((query: string) => {
    if (abortRef.current) abortRef.current.abort();
    const ctrl = new AbortController();
    abortRef.current = ctrl;

    setState({
      steps: [],
      isLoading: true,
      error: null,
    });

    resolveStream(
      query,
      (step) => {
        if (ctrl.signal.aborted) return;
        setState((s) => ({ ...s, steps: [...s.steps, step] }));
      },
      ctrl.signal,
    )
      .then((result) => {
        if (ctrl.signal.aborted) return;
        onResult(result);
        setState({
          steps: result.steps,
          isLoading: false,
          error: null,
        });
      })
      .catch((e) => {
        if (ctrl.signal.aborted) return;
        setState((s) => ({
          ...s,
          isLoading: false,
          error: e.message || "Resolution failed",
        }));
      });
  }, [onResult]);

  const restore = useCallback((entry: ResolveResult) => {
    abortRef.current?.abort();
    setState({ steps: entry.steps, isLoading: false, error: null });
  }, []);

  return { ...state, resolve, restore };
}
