import type { CircuitComponent, Point } from '../../types/circuit';
import type { Wire } from '../../types/wire';
import { getComponentTerminals } from '../circuit/terminalGeometry';
import type {
  ElectricalNet,
  ExtractedTopology,
  NetlistDiagnostic,
  TerminalReference,
} from './types';

const EPSILON = 1e-6;

function coordinateKey(point: Point): string {
  return `${Math.round(point.x / EPSILON)},${Math.round(point.y / EPSILON)}`;
}

function terminalKey(componentId: string, terminalId: string): string {
  return `terminal:${componentId}:${terminalId}`;
}

class DisjointSet {
  private parent = new Map<string, string>();
  private rank = new Map<string, number>();

  add(value: string): void {
    if (!this.parent.has(value)) {
      this.parent.set(value, value);
      this.rank.set(value, 0);
    }
  }

  find(value: string): string {
    this.add(value);
    const parent = this.parent.get(value)!;
    if (parent !== value) {
      const root = this.find(parent);
      this.parent.set(value, root);
      return root;
    }
    return value;
  }

  union(a: string, b: string): void {
    let rootA = this.find(a);
    let rootB = this.find(b);
    if (rootA === rootB) return;

    const rankA = this.rank.get(rootA) ?? 0;
    const rankB = this.rank.get(rootB) ?? 0;
    if (rankA < rankB) [rootA, rootB] = [rootB, rootA];

    this.parent.set(rootB, rootA);
    if (rankA === rankB) {
      this.rank.set(rootA, rankA + 1);
    }
  }
}

function samePoint(a: Point, b: Point): boolean {
  return Math.abs(a.x - b.x) <= EPSILON &&
    Math.abs(a.y - b.y) <= EPSILON;
}

/** True only when point lies on a segment; callers deliberately test wire endpoints. */
function pointOnSegment(point: Point, start: Point, end: Point): boolean {
  const cross =
    (point.x - start.x) * (end.y - start.y) -
    (point.y - start.y) * (end.x - start.x);
  if (Math.abs(cross) > EPSILON) return false;

  const dot =
    (point.x - start.x) * (end.x - start.x) +
    (point.y - start.y) * (end.y - start.y);
  if (dot < -EPSILON) return false;

  const lengthSquared =
    (end.x - start.x) ** 2 + (end.y - start.y) ** 2;
  return dot <= lengthSquared + EPSILON;
}

function wirePointKey(wireId: string, index: number): string {
  return `wire:${wireId}:${index}`;
}

/**
 * Extracts electrical nets from the editor's current geometry.
 *
 * Connectivity rules:
 * - Every polyline is electrically continuous along its own points.
 * - Different wires connect when their vertices share a coordinate.
 * - A wire endpoint touching the interior of another wire segment is a junction.
 * - Two segments crossing in their interiors do NOT connect.
 * - A component terminal connects only when it coincides with a wire endpoint.
 * - Every GND symbol belongs to the global SPICE node 0.
 */
export function extractElectricalNets(
  components: CircuitComponent[],
  wires: Wire[],
): ExtractedTopology {
  const sets = new DisjointSet();
  const diagnostics: NetlistDiagnostic[] = [];
  const terminalReferences: TerminalReference[] = [];
  const terminalCoordinates = new Map<string, Point>();
  const wirePointCoordinates = new Map<string, Point>();
  const wireById = new Map(wires.map((wire) => [wire.id, wire]));

  const allTerminals = components.flatMap((component) =>
    getComponentTerminals(component).map((terminal) => ({
      component,
      terminal,
    })),
  );

  for (const { component, terminal } of allTerminals) {
    const key = terminalKey(component.id, terminal.terminalId);
    sets.add(key);
    terminalCoordinates.set(key, terminal);
    terminalReferences.push({
      componentId: component.id,
      componentLabel: component.label,
      terminalId: terminal.terminalId,
      point: { x: terminal.x, y: terminal.y },
    });
  }

  for (const wire of wires) {
    if (wire.points.length < 2) {
      diagnostics.push({
        severity: 'warning',
        code: 'wire-too-short',
        message: `O fio ${wire.id} possui menos de dois pontos e foi ignorado.`,
        wireId: wire.id,
      });
      continue;
    }

    wire.points.forEach((point, index) => {
      const key = wirePointKey(wire.id, index);
      sets.add(key);
      wirePointCoordinates.set(key, point);
      if (index > 0) {
        sets.union(key, wirePointKey(wire.id, index - 1));
      }
    });
  }

  // A shared vertex is an explicit junction between different wire objects.
  const verticesByCoordinate = new Map<string, string[]>();
  for (const wire of wires) {
    wire.points.forEach((point, index) => {
      const key = coordinateKey(point);
      const entries = verticesByCoordinate.get(key) ?? [];
      entries.push(wirePointKey(wire.id, index));
      verticesByCoordinate.set(key, entries);
    });
  }
  for (const entries of verticesByCoordinate.values()) {
    for (let index = 1; index < entries.length; index += 1) {
      sets.union(entries[0], entries[index]);
    }
  }

  // A wire endpoint may explicitly terminate on the interior of another wire.
  for (let aIndex = 0; aIndex < wires.length; aIndex += 1) {
    const a = wires[aIndex];
    if (a.points.length < 2) continue;
    const endpoints = [
      { point: a.points[0], key: wirePointKey(a.id, 0) },
      {
        point: a.points[a.points.length - 1],
        key: wirePointKey(a.id, a.points.length - 1),
      },
    ];

    for (let bIndex = 0; bIndex < wires.length; bIndex += 1) {
      if (aIndex === bIndex) continue;
      const b = wires[bIndex];
      for (const endpoint of endpoints) {
        const touches = b.points.slice(0, -1).some((start, index) =>
          pointOnSegment(endpoint.point, start, b.points[index + 1]),
        );
        if (touches) {
          sets.union(endpoint.key, wirePointKey(b.id, 0));
        }
      }
    }
  }

  // Only wire endpoints attach to component terminals. A wire passing over
  // a terminal or containing it as an incidental waypoint does not connect.
  for (const { component, terminal } of allTerminals) {
    const key = terminalKey(component.id, terminal.terminalId);
    for (const wire of wires) {
      if (wire.points.length < 2) continue;
      const first = wire.points[0];
      const lastIndex = wire.points.length - 1;
      const last = wire.points[lastIndex];

      if (samePoint(terminal, first)) {
        sets.union(key, wirePointKey(wire.id, 0));
      }
      if (samePoint(terminal, last)) {
        sets.union(key, wirePointKey(wire.id, lastIndex));
      }
    }
  }

  // All conventional ground symbols share SPICE node 0, even without wires.
  const groundTerminals = allTerminals.filter(
    ({ component }) => component.type === 'gnd',
  );
  if (groundTerminals.length > 0) {
    const firstGround = terminalKey(
      groundTerminals[0].component.id,
      groundTerminals[0].terminal.terminalId,
    );
    for (const { component, terminal } of groundTerminals.slice(1)) {
      sets.union(
        firstGround,
        terminalKey(component.id, terminal.terminalId),
      );
    }
  }

  const groundRoot = groundTerminals.length > 0
    ? sets.find(terminalKey(
        groundTerminals[0].component.id,
        groundTerminals[0].terminal.terminalId,
      ))
    : null;

  const terminalsByRoot = new Map<string, TerminalReference[]>();
  for (const reference of terminalReferences) {
    const root = sets.find(
      terminalKey(reference.componentId, reference.terminalId),
    );
    const list = terminalsByRoot.get(root) ?? [];
    list.push(reference);
    terminalsByRoot.set(root, list);
  }

  const wiresByRoot = new Map<string, Set<string>>();
  for (const wire of wires) {
    if (wire.points.length === 0) continue;
    const root = sets.find(wirePointKey(wire.id, 0));
    const ids = wiresByRoot.get(root) ?? new Set<string>();
    ids.add(wire.id);
    wiresByRoot.set(root, ids);
  }

  const roots = new Set<string>([
    ...terminalsByRoot.keys(),
    ...wiresByRoot.keys(),
  ]);

  const rootSortKey = (root: string): string => {
    const terminals = terminalsByRoot.get(root) ?? [];
    if (terminals.length > 0) {
      return terminals
        .map((terminal) => `${terminal.componentLabel}.${terminal.terminalId}`)
        .sort()[0];
    }
    const wireIds = [...(wiresByRoot.get(root) ?? [])].sort();
    return `~wire:${wireIds[0] ?? root}`;
  };

  const nonGroundRoots = [...roots]
    .filter((root) => root !== groundRoot)
    .sort((a, b) => rootSortKey(a).localeCompare(rootSortKey(b)));

  const nodeNames = new Map<string, string>();
  if (groundRoot) nodeNames.set(groundRoot, '0');
  nonGroundRoots.forEach((root, index) => {
    nodeNames.set(root, `N${String(index + 1).padStart(3, '0')}`);
  });

  const nets: ElectricalNet[] = [...roots]
    .sort((a, b) => {
      if (a === groundRoot) return -1;
      if (b === groundRoot) return 1;
      return rootSortKey(a).localeCompare(rootSortKey(b));
    })
    .map((root) => ({
      id: root,
      nodeName: nodeNames.get(root) ?? '0',
      isGround: root === groundRoot,
      terminals: terminalsByRoot.get(root) ?? [],
      wireIds: [...(wiresByRoot.get(root) ?? [])].sort(),
    }));

  const terminalNodes: Record<string, string> = {};
  for (const reference of terminalReferences) {
    const root = sets.find(
      terminalKey(reference.componentId, reference.terminalId),
    );
    terminalNodes[`${reference.componentId}:${reference.terminalId}`] =
      nodeNames.get(root) ?? '0';
  }

  for (const { component, terminal } of allTerminals) {
    if (component.type === 'gnd') continue;
    const key = terminalKey(component.id, terminal.terminalId);
    const root = sets.find(key);
    if ((wiresByRoot.get(root)?.size ?? 0) === 0) {
      diagnostics.push({
        severity: 'warning',
        code: 'unwired-terminal',
        message: `O terminal ${component.label}.${terminal.terminalId} não está conectado a um fio.`,
        componentId: component.id,
        terminalId: terminal.terminalId,
      });
    }
  }

  // Keep these maps intentionally used in the extraction path to make
  // the geometric identity rules explicit and easy to extend.
  void terminalCoordinates;
  void wirePointCoordinates;
  void wireById;

  return { nets, terminalNodes, diagnostics };
}
