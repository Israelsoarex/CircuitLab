import type { CircuitComponent } from '../../types/circuit';
import type { ComponentType } from './ComponentPalette';

import { GRID_WIDTH, GRID_HEIGHT } from './Grid';

export const GRID_UNIT = 10;

export interface Footprint {
  columns: number;
  rows: number;
}

export const COMPONENT_FOOTPRINTS: Record<ComponentType, Footprint> = {
  ac_source: { columns: 4, rows: 4 },
  capacitor: { columns: 4, rows: 4 },
  current_source: { columns: 4, rows: 4 },
  diode: { columns: 4, rows: 4 },
  dc_source: { columns: 4, rows: 4 },
  gnd: { columns: 4, rows: 4 },
  inductor: { columns: 4, rows: 4 },
  pwm_source: { columns: 4, rows: 4 },
  resistor: { columns: 4, rows: 4 },
};

export interface ComponentBounds {
  left: number;
  top: number;
  right: number;
  bottom: number;
}

export function getFootprint(type: ComponentType): Footprint {
  return COMPONENT_FOOTPRINTS[type];
}
 
export interface AnnotationOffsets {
  label: { x: number; y: number };
  value: { x: number; y: number };
}

/**
 * Posições iniciais das anotações em coordenadas locais
 * do componente.
 *
 * Os valores são independentes da rotação e do espelhamento.
 * Podem ser ajustados individualmente para cada componente.
 */
export const COMPONENT_ANNOTATION_OFFSETS: Record<
  ComponentType,
  AnnotationOffsets
> = {
  resistor: {
    label: { x: 0, y: -14 },
    value: { x: 0, y: 14 },
  },

  capacitor: {
    label: { x: 0, y: -14 },
    value: { x: 0, y: 14 },
  },

  inductor: {
    label: { x: 0, y: -14 },
    value: { x: 0, y: 14 },
  },

  diode: {
    label: { x: 0, y: -14 },
    value: { x: 0, y: 14 },
  },

  dc_source: {
    label: { x: 0, y: -14 },
    value: { x: 0, y: 14 },
  },

  ac_source: {
    label: { x: 0, y: -14 },
    value: { x: 0, y: 14 },
  },

  current_source: {
    label: { x: 0, y: -14 },
    value: { x: 0, y: 14 },
  },

  pwm_source: {
    label: { x: 0, y: -14 },
    value: { x: 0, y: 14 },
  },

  gnd: {
    label: { x: 0, y: 0 },
    value: { x: 0, y: 0 },
  },
};

export function getDefaultAnnotationOffset(
  type: ComponentType,
  kind: 'label' | 'value',
): { x: number; y: number } {
  return COMPONENT_ANNOTATION_OFFSETS[type][kind];
}

/**
 * Retorna as dimensões visuais após a rotação.
 * Em 90° e 270°, largura e altura são trocadas.
 */
export function getOrientedFootprint(
  component: Pick<CircuitComponent, 'type' | 'rotation'>,
): Footprint {
  const footprint = getFootprint(component.type);

  const rotation = ((component.rotation ?? 0) % 360 + 360) % 360;

  if (rotation === 90 || rotation === 270) {
    return {
      columns: footprint.rows,
      rows: footprint.columns,
    };
  }

  return footprint;
}

export function getComponentBounds(
  component: Pick<CircuitComponent, 'type' | 'x' | 'y' | 'rotation'>,
): ComponentBounds {
  const footprint = getOrientedFootprint(component);

  const width = footprint.columns * GRID_UNIT;
  const height = footprint.rows * GRID_UNIT;

  return {
    left: component.x,
    top: component.y,
    right: component.x + width,
    bottom: component.y + height,
  };
}

export function intersects(
  a: ComponentBounds,
  b: ComponentBounds,
): boolean {
  return (
    a.left < b.right &&
    a.right > b.left &&
    a.top < b.bottom &&
    a.bottom > b.top
  );
}

export function isInsideGrid(
  component: Pick<CircuitComponent, 'type' | 'x' | 'y' | 'rotation'>,
): boolean {
  const bounds = getComponentBounds(component);

  return (
    bounds.left >= 0 &&
    bounds.top >= 0 &&
    bounds.right <= GRID_WIDTH &&
    bounds.bottom <= GRID_HEIGHT
  );
}

export function hasCollision(
  candidate: CircuitComponent,
  components: CircuitComponent[],
): boolean {
  const candidateBounds = getComponentBounds(candidate);

  return components.some((other) => {
    if (other.id === candidate.id) {
      return false;
    }

    return intersects(
      candidateBounds,
      getComponentBounds(other),
    );
  });
}

export function canPlace(
  candidate: CircuitComponent,
  components: CircuitComponent[],
): boolean {
  return (
    isInsideGrid(candidate) &&
    !hasCollision(candidate, components)
  );
}

export function snapToGrid(value: number): number {
  return Math.round(value / GRID_UNIT) * GRID_UNIT;
}

export function findFreePosition(
  type: ComponentType,
  desiredX: number,
  desiredY: number,
  components: CircuitComponent[],
): { x: number; y: number } | null {
  const footprint = getFootprint(type);

  const width = footprint.columns * GRID_UNIT;
  const height = footprint.rows * GRID_UNIT;

  const startX = Math.max(0, snapToGrid(desiredX));
  const startY = Math.max(0, snapToGrid(desiredY));

  const maxX = GRID_WIDTH - width;
  const maxY = GRID_HEIGHT - height;

  const initial = {
    x: Math.min(startX, maxX),
    y: Math.min(startY, maxY),
  };

  const initialCandidate: CircuitComponent = {
    id: '__placement_test__',
    type,
    x: initial.x,
    y: initial.y,
    rotation: 0,
    flipX: false,
    flipY: false,
    label: '',
    value: '',
  };

  if (canPlace(initialCandidate, components)) {
    return initial;
  }

  for (let radius = 1; radius <= 100; radius++) {
    for (let dy = -radius; dy <= radius; dy++) {
      for (let dx = -radius; dx <= radius; dx++) {
        if (Math.max(Math.abs(dx), Math.abs(dy)) !== radius) {
          continue;
        }

        const x = initial.x + dx * GRID_UNIT;
        const y = initial.y + dy * GRID_UNIT;

        if (
          x < 0 ||
          y < 0 ||
          x + width > GRID_WIDTH ||
          y + height > GRID_HEIGHT
        ) {
          continue;
        }

        const candidate: CircuitComponent = {
          ...initialCandidate,
          x,
          y,
        };

        if (canPlace(candidate, components)) {
          return { x, y };
        }
      }
    }
  }

  return null;
}