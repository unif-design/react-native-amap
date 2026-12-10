export function linkMapSignals(signals: readonly AbortSignal[]) {
  const controller = new AbortController();
  const abort = () => controller.abort();
  for (const signal of signals) {
    signal.addEventListener('abort', abort);
    if (signal.aborted) {
      abort();
    }
  }
  return {
    signal: controller.signal,
    dispose() {
      for (const signal of signals) {
        signal.removeEventListener('abort', abort);
      }
    },
  };
}
