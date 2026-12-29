import { expect, test } from "vitest";
import cases from "../fixtures/recommendation-cases.json";
import { recommend, type EngineRequest } from "@/lib/recommend/engine";

// The expected answers were written by the Python engine (recommender/tests/make_fixtures.py).
test.each(cases.map((c, i) => [i, c] as const))("TypeScript and Python agree on case %i", (_, c) => {
  const { ranked, excluded, weights, version } = recommend(c.request as unknown as EngineRequest);
  expect(version).toBe(c.expected.version);
  expect(ranked.map((r) => r.id)).toEqual(c.expected.ranked.map((r) => r.id));
  expect(excluded).toEqual(c.expected.excluded);
  for (const [i, r] of ranked.entries()) {
    const e = c.expected.ranked[i];
    expect(r.reasons).toEqual(e.reasons);
    expect(r.cautions).toEqual(e.cautions);
    expect(Math.abs(r.score - e.score)).toBeLessThanOrEqual(0.11); // last printed digit may round differently
    for (const k of ["distance", "price", "availability", "quality"] as const) {
      expect(Math.abs(r.components[k] - e.components[k])).toBeLessThanOrEqual(0.11);
      expect(weights[k]).toBeCloseTo(c.expected.weights[k], 10);
    }
    expect(r.total_price).toBeCloseTo(e.total_price, 1);
  }
});
