import "server-only";
import { env } from "@/lib/env";
import type { RecommendationResult } from "@/lib/types";
import { recommend, type EngineRequest } from "./engine";

/** Asks the Python service first; uses the built-in engine if it is not reachable. */
export async function getRecommendations(request: EngineRequest): Promise<RecommendationResult> {
  if (env.recommenderUrl) {
    try {
      const res = await fetch(`${env.recommenderUrl}/v1/recommendations`, {
        method: "POST",
        headers: { "Content-Type": "application/json", ...(env.recommenderToken && { Authorization: `Bearer ${env.recommenderToken}` }) },
        body: JSON.stringify(request),
        signal: AbortSignal.timeout(2500),
        cache: "no-store",
      });
      if (!res.ok) throw new Error(`HTTP ${res.status}`);
      return { ...(await res.json()), engine: "fastapi" };
    } catch (error) {
      console.warn("Recommendation service unavailable, using the built-in engine:", (error as Error).message);
    }
  }
  return { ...recommend(request), engine: "built-in" };
}
