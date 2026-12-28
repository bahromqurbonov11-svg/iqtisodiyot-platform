/** Test paytida shuncha marta saytdan chiqilsa, natija rasmiy hisoblanmaydi. Baza qismi: docs/test-away.sql */
export const VOID_AFTER = 2;

/** Rasmiy hisoblanmagan urinish: `points` 0 bo‘lib keladi, haqiqiy natija `actual` da turadi. */
export const isVoid = (attempt: { away?: number }) => (attempt.away ?? 0) >= VOID_AFTER;
