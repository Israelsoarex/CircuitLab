import type { Point } from './circuit';

export interface Wire {
  id: string;
  points: Point[];
  label?: string;
}

export interface WireSegment {
  id: string;
  wireId: string;
  index: number;
  start: Point;
  end: Point;
}

export interface WireJunction extends Point {
  wireIds: string[];
}

export function getWireSegments(wires: Wire[]): WireSegment[] {
  return wires.flatMap((wire) =>
    wire.points.slice(0, -1).map((point, index) => ({
      id: `${wire.id}:${index}`,
      wireId: wire.id,
      index,
      start: point,
      end: wire.points[index + 1],
    })),
  );
}

/**
 * Uma junção existe quando extremidades de segmentos
 * pertencentes a fios diferentes compartilham coordenadas.
 */
export function getWireJunctions(wires: Wire[]): WireJunction[] {
  const connections = new Map<string, WireJunction>();

  for (const wire of wires) {
    for (let i = 0; i < wire.points.length; i++) {
      const point = wire.points[i];
      const key = `${point.x},${point.y}`;

      let junction = connections.get(key);

      if (!junction) {
        junction = {
          x: point.x,
          y: point.y,
          wireIds: [],
        };

        connections.set(key, junction);
      }

      if (!junction.wireIds.includes(wire.id)) {
        junction.wireIds.push(wire.id);
      }
    }
  }

  return [...connections.values()].filter(
    (junction) => junction.wireIds.length >= 2,
  );
}