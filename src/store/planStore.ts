/**
 * DEMO stand-in for accounts and payments: which plan the user is on.
 * Free: manual CAST, import, Show in report. Pro: AI analysis (Check against report).
 */
import { create } from 'zustand';
import { persist } from 'zustand/middleware';

export type Plan = 'free' | 'pro';

interface PlanState {
  plan: Plan;
  setPlan: (plan: Plan) => void;
}

export const usePlanStore = create<PlanState>()(
  persist((set) => ({ plan: 'free', setPlan: (plan) => set({ plan }) }), {
    name: 'cast-studio:plan',
  }),
);
