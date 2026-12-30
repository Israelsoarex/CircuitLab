
import { create } from 'zustand';

import type { CircuitComponent } from '../types/circuit';
import type { Wire } from '../types/wire';

interface CircuitState {
  // Elementos do circuito
  components: CircuitComponent[];
  wires: Wire[];

  // Componentes
  addComponent: (
    component: Omit<CircuitComponent, 'id'> & { id?: string },
  ) => void;

  updateComponent: (
    id: string,
    updates: Partial<Omit<CircuitComponent, 'id'>>,
  ) => void;

  moveComponent: (
    id: string,
    x: number,
    y: number,
  ) => void;

  removeComponent: (id: string) => void;
  setComponents: (components: CircuitComponent[]) => void;

  // Fios
  addWire: (
    wire: Omit<Wire, 'id'> & { id?: string },
  ) => void;

  updateWire: (
    id: string,
    updates: Partial<Omit<Wire, 'id'>>,
  ) => void;

  removeWire: (id: string) => void;
  setWires: (wires: Wire[]) => void;

  // Circuito
  clearCircuit: () => void;
}

let componentCounter = 0;
let wireCounter = 0;

function generateComponentId(): string {
  componentCounter += 1;
  return `component_${Date.now()}_${componentCounter}`;
}

function generateWireId(): string {
  wireCounter += 1;
  return `wire_${Date.now()}_${wireCounter}`;
}

export const useCircuitStore = create<CircuitState>((set) => ({
  components: [],
  wires: [],

  // =====================================
  // COMPONENTES
  // =====================================

  addComponent: (component) =>
    set((state) => ({
      components: [
        ...state.components,
        {
          ...component,
          id: component.id ?? generateComponentId(),
        },
      ],
    })),

  updateComponent: (id, updates) =>
    set((state) => ({
      components: state.components.map((component) =>
        component.id === id
          ? { ...component, ...updates }
          : component,
      ),
    })),

  moveComponent: (id, x, y) =>
    set((state) => ({
      components: state.components.map((component) =>
        component.id === id
          ? { ...component, x, y }
          : component,
      ),
    })),

  removeComponent: (id) =>
    set((state) => ({
      components: state.components.filter(
        (component) => component.id !== id,
      ),
    })),

  setComponents: (components) =>
    set({ components }),

  // =====================================
  // FIOS
  // =====================================

  addWire: (wire) =>
    set((state) => ({
      wires: [
        ...state.wires,
        {
          ...wire,
          id: wire.id ?? generateWireId(),
        },
      ],
    })),

  updateWire: (id, updates) =>
    set((state) => ({
      wires: state.wires.map((wire) =>
        wire.id === id
          ? { ...wire, ...updates }
          : wire,
      ),
    })),

  removeWire: (id) =>
    set((state) => ({
      wires: state.wires.filter(
        (wire) => wire.id !== id,
      ),
    })),

  setWires: (wires) =>
    set({ wires }),

  // =====================================
  // CIRCUITO
  // =====================================

  clearCircuit: () =>
    set({
      components: [],
      wires: [],
    }),
}));
