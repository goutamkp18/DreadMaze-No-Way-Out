import { runEmpiricalBenchmarks, BenchmarkSuiteResult } from '../algorithms/benchmark';

let workerInstance: Worker | null = null;

function getWorker(): Worker | null {
  if (typeof Worker === 'undefined') return null;
  if (!workerInstance) {
    workerInstance = new Worker(new URL('./algorithmWorker.ts', import.meta.url), {
      type: 'module',
    });
  }
  return workerInstance;
}

export function runBenchmarkInWorker(
  sizes: number[] = [15, 21, 31, 41],
  seeds: number[] = [104729, 224737, 350377]
): Promise<BenchmarkSuiteResult> {
  const worker = getWorker();
  if (!worker) {
    return Promise.resolve(runEmpiricalBenchmarks(sizes, seeds));
  }

  return new Promise((resolve, reject) => {
    const id = `${Date.now()}-${Math.random()}`;
    const handler = (e: MessageEvent) => {
      if (e.data?.id !== id) return;
      worker.removeEventListener('message', handler);
      if (e.data.ok) {
        resolve(e.data.result as BenchmarkSuiteResult);
      } else {
        reject(new Error(e.data.error || 'Worker error'));
      }
    };
    worker.addEventListener('message', handler);
    worker.postMessage({ id, type: 'BENCHMARK', sizes, seeds });
  });
}
