/** Keeps a loading state visible for at least `minMs`, so near-instant responses still register as real feedback. */
export async function withMinDuration<T>(promise: Promise<T>, minMs = 450): Promise<T> {
  const start = Date.now()
  try {
    return await promise
  } finally {
    const elapsed = Date.now() - start
    if (elapsed < minMs) {
      await new Promise((resolve) => setTimeout(resolve, minMs - elapsed))
    }
  }
}
