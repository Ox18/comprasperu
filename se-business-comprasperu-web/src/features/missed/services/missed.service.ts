import type { MissedOffer, MissedReason } from "../repositories/missed.repository";

export const REASONS: MissedReason[] = ["ya_avisada", "super", "precio_bajo", "descartada", "sin_revisar"];

export interface MissedPage { items: MissedOffer[]; counts: Record<string, number>; total: number; page: number; size: number }

export interface MissedService {
  list(reason: MissedReason | null, page: number, size: number): Promise<MissedPage>;
}
