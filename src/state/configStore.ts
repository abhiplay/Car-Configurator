import { create } from 'zustand';
import { createJSONStorage, persist } from 'zustand/middleware';
import { gtrNismo } from '../data/gtrNismo';
import {
  resetAll as resetAllSelections,
  sanitizeSelections,
  selectOption,
  type SelectionResult,
} from '../domain/configuration';
import { getOption } from '../domain/catalogue';
import type { CategoryId, SectionId, Selections, TabId, Vehicle } from '../domain/types';

export type Panel = 'options' | 'breakdown' | 'collapsed';

export interface Toast {
  id: number;
  kind: 'success' | 'warning' | 'error' | 'info';
  message: string;
}

type Pending = Extract<SelectionResult, { status: 'needs-confirmation' }> & { optionId: string };
type Blocked = Extract<SelectionResult, { status: 'blocked' }> & { category: CategoryId; optionId: string };

interface ConfigState {
  vehicle: Vehicle;
  /** Single source of truth for the configuration. Prices are always derived from this. */
  selections: Selections;
  activeTab: TabId;
  /** Open section per tab (Performance has sections); kept while switching tabs. */
  activeSection: Partial<Record<TabId, SectionId>>;
  /** Customization cards and the price breakdown never share the screen. */
  panel: Panel;
  pending: Pending | null;
  blocked: Blocked | null;
  confirmingResetAll: boolean;
  toasts: Toast[];

  setTab: (tab: TabId) => void;
  setSection: (tab: TabId, section: SectionId) => void;
  setPanel: (panel: Panel) => void;
  select: (category: CategoryId, optionId: string) => void;
  confirmPending: () => void;
  cancelPending: () => void;
  dismissBlocked: () => void;
  resetCategory: (category: CategoryId) => void;
  requestResetAll: () => void;
  confirmResetAll: () => void;
  cancelResetAll: () => void;
  notify: (kind: Toast['kind'], message: string) => void;
  dismissToast: (id: number) => void;
}

let toastId = 0;

export const useConfigStore = create<ConfigState>()(
  persist(
    (set, get) => ({
      vehicle: gtrNismo,
      selections: { ...gtrNismo.defaults },
      activeTab: 'exterior',
      activeSection: {},
      panel: 'options',
      pending: null,
      blocked: null,
      confirmingResetAll: false,
      toasts: [],

      // Choosing a tab always brings its options into view (and closes the breakdown).
      setTab: (activeTab) => set({ activeTab, panel: 'options' }),
      setPanel: (panel) => set({ panel }),
      setSection: (tab, section) => set((s) => ({ activeSection: { ...s.activeSection, [tab]: section } })),

      select: (category, optionId) => {
        const { vehicle, selections } = get();
        if (selections[category] === optionId) return;
        const result = selectOption(vehicle, selections, category, optionId);
        switch (result.status) {
          case 'applied': {
            set({ selections: result.next, blocked: null });
            // Options added earlier as requirements stay (and stay priced) when the option that
            // needed them is removed — say so rather than leave a silent charge.
            const leftover = vehicle.rules
              .filter((r) => r.kind === 'requires' && r.optionId === selections[category])
              .map((r) => (r.kind === 'requires' ? getOption(vehicle, r.requires) : undefined))
              .filter((o): o is NonNullable<typeof o> => !!o && result.next[o.category] === o.id && o.price > 0);
            if (leftover.length) {
              const names = leftover.map((o) => o.name).join(' and ');
              get().notify('info', `${names} ${leftover.length > 1 ? 'are' : 'is'} still in your build. Reset ${leftover.length > 1 ? 'them' : 'it'} if no longer needed.`);
            }
            break;
          }
          case 'needs-confirmation':
            set({ pending: { ...result, optionId }, blocked: null });
            break;
          case 'blocked':
            set({ blocked: { ...result, category, optionId } });
            break;
          case 'invalid':
            get().notify('error', result.reason);
            break;
        }
      },

      confirmPending: () => {
        const { pending } = get();
        if (pending) set({ selections: pending.next, pending: null });
      },
      cancelPending: () => set({ pending: null }),
      dismissBlocked: () => set({ blocked: null }),

      // Resetting goes through the same rules as selecting, so a reset can't leave a
      // dependency broken (e.g. resetting the ECU while upgraded turbos are fitted).
      resetCategory: (category) => get().select(category, get().vehicle.defaults[category]),

      requestResetAll: () => set({ confirmingResetAll: true }),
      confirmResetAll: () => {
        set((s) => ({ selections: resetAllSelections(s.vehicle), confirmingResetAll: false, blocked: null }));
        get().notify('success', 'Configuration reset to the standard specification.');
      },
      cancelResetAll: () => set({ confirmingResetAll: false }),

      notify: (kind, message) => {
        const id = ++toastId;
        set((s) => ({ toasts: [...s.toasts, { id, kind, message }] }));
        window.setTimeout(() => get().dismissToast(id), 4500);
      },
      dismissToast: (id) => set((s) => ({ toasts: s.toasts.filter((t) => t.id !== id) })),
    }),
    {
      name: 'car-configurator:draft',
      version: 1,
      storage: createJSONStorage(() => localStorage),
      // Persist only the draft — vehicle data always comes fresh from the catalogue.
      partialize: (s) => ({ vehicleId: s.vehicle.id, selections: s.selections }),
      merge: (persisted, current) => {
        const saved = persisted as { vehicleId?: string; selections?: unknown } | undefined;
        if (!saved || saved.vehicleId !== current.vehicle.id) return current;
        const { selections, dropped } = sanitizeSelections(current.vehicle, saved.selections);
        const toasts: Toast[] = dropped.length
          ? [
              {
                id: ++toastId,
                kind: 'warning',
                message: `Some saved options are no longer available (${dropped.join(', ')}) and were reset to standard.`,
              },
            ]
          : [];
        return { ...current, selections, toasts };
      },
    },
  ),
);
