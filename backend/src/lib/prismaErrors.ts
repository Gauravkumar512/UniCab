// Duck-typed rather than `instanceof Prisma.PrismaClientKnownRequestError` —
// driver adapters (@prisma/adapter-pg) don't reliably preserve that
// prototype chain, so `instanceof` can silently miss a real P2002.
export function isUniqueConstraintViolation(err: unknown): boolean {
  return typeof err === 'object' && err !== null && 'code' in err && err.code === 'P2002';
}
