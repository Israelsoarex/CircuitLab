
import React, {
  useMemo,
  useCallback,
  useState,
  useEffect,
} from 'react';

import {
  View,
  StyleSheet,
} from 'react-native';

import Svg, {
  Line,
  Circle,
} from 'react-native-svg';

import {
  Gesture,
  GestureDetector,
} from 'react-native-gesture-handler';

import { runOnJS } from 'react-native-reanimated';

import type {
  Wire,
  WireSegment,
} from '../../types/wire';

import {
  getWireSegments,
  getWireJunctions,
} from '../../types/wire';

interface WireLayerProps {
  wires: Wire[];
  width: number;
  height: number;
  zoom?: number;
  drawing?: boolean;
  observedSegmentId?: string | null;
  traceColor?: string;

  onSegmentPress?: (
    segment: WireSegment,
    x: number,
    y: number,
  ) => void;

  onEmptyPress?: (x: number, y: number) => void;

  onSelectionChange?: (
    segmentIds: string[],
    networkSelected: boolean,
  ) => void;
}

const WIRE_COLOR = '#8DA9C4';
const SELECTED_COLOR = '#FFD54A';

const WIRE_WIDTH = 1.6;
const SELECTED_WIDTH = 2.8;

const JUNCTION_RADIUS = 2;
const HIT_RADIUS = 12;

function distanceToSegment(
  x: number,
  y: number,
  segment: WireSegment,
): number {
  const dx = segment.end.x - segment.start.x;
  const dy = segment.end.y - segment.start.y;

  const lengthSquared = dx * dx + dy * dy;

  if (lengthSquared === 0) {
    return Math.hypot(
      x - segment.start.x,
      y - segment.start.y,
    );
  }

  const t = Math.max(
    0,
    Math.min(
      1,
      (
        (x - segment.start.x) * dx +
        (y - segment.start.y) * dy
      ) / lengthSquared,
    ),
  );

  const projectedX = segment.start.x + t * dx;
  const projectedY = segment.start.y + t * dy;

  return Math.hypot(
    x - projectedX,
    y - projectedY,
  );
}

function pointKey(x: number, y: number): string {
  return `${x},${y}`;
}

function getConnectedNetwork(
  selectedSegment: WireSegment,
  segments: WireSegment[],
): string[] {
  const adjacency = new Map<string, Set<string>>();

  const addConnection = (a: string, b: string) => {
    if (!adjacency.has(a)) {
      adjacency.set(a, new Set());
    }

    if (!adjacency.has(b)) {
      adjacency.set(b, new Set());
    }

    adjacency.get(a)!.add(b);
    adjacency.get(b)!.add(a);
  };

  // Segmentos consecutivos da mesma polilinha.
  const byWire = new Map<string, WireSegment[]>();

  for (const segment of segments) {
    const list = byWire.get(segment.wireId) ?? [];

    list.push(segment);
    byWire.set(segment.wireId, list);
  }

  for (const list of byWire.values()) {
    list.sort((a, b) => a.index - b.index);

    for (let i = 0; i < list.length - 1; i++) {
      if (list[i + 1].index === list[i].index + 1) {
        addConnection(list[i].id, list[i + 1].id);
      }
    }
  }

  // Conexões entre endpoints compartilhados.
  const endpointMap = new Map<string, string[]>();

  for (const segment of segments) {
    for (const point of [
      segment.start,
      segment.end,
    ]) {
      const key = pointKey(point.x, point.y);
      const list = endpointMap.get(key) ?? [];

      list.push(segment.id);
      endpointMap.set(key, list);
    }
  }

  for (const ids of endpointMap.values()) {
    for (let i = 0; i < ids.length; i++) {
      for (let j = i + 1; j < ids.length; j++) {
        addConnection(ids[i], ids[j]);
      }
    }
  }

  const visited = new Set<string>();
  const queue = [selectedSegment.id];

  while (queue.length > 0) {
    const current = queue.shift()!;

    if (visited.has(current)) continue;

    visited.add(current);

    for (const neighbor of adjacency.get(current) ?? []) {
      if (!visited.has(neighbor)) {
        queue.push(neighbor);
      }
    }
  }

  return Array.from(visited);
}

export default function WireLayer({
  wires,
  width,
  height,
  drawing = false,
  observedSegmentId = null,
  traceColor = '#35D6FF',
  onSegmentPress,
  onEmptyPress,
  onSelectionChange,
}: WireLayerProps) {
  const segments = useMemo(
    () => getWireSegments(wires),
    [wires],
  );

  const junctions = useMemo(
    () => getWireJunctions(wires),
    [wires],
  );

  const [selectedSegmentIds, setSelectedSegmentIds] =
    useState<string[]>([]);

  const [networkSelected, setNetworkSelected] =
    useState(false);

  const clearSelection = useCallback(() => {
    setSelectedSegmentIds([]);
    setNetworkSelected(false);
    onSelectionChange?.([], false);
  }, [onSelectionChange]);

  useEffect(() => {
    const existingIds = new Set(
      segments.map((segment) => segment.id),
    );

    setSelectedSegmentIds((current) => {
      const next = current.filter((id) =>
        existingIds.has(id),
      );

      if (next.length !== current.length) {
        setNetworkSelected(false);
        onSelectionChange?.(next, false);
      }

      return next;
    });
  }, [segments, onSelectionChange]);

  const handleTap = useCallback(
    (x: number, y: number) => {
      let closestSegment: WireSegment | null = null;
      let minimumDistance = Infinity;

      for (const segment of segments) {
        const distance = distanceToSegment(
          x,
          y,
          segment,
        );

        if (distance < minimumDistance) {
          minimumDistance = distance;
          closestSegment = segment;
        }
      }

      // Durante o desenho, tocar num fio conecta nele.
      // Não seleciona o segmento nem a rede.
      if (drawing && closestSegment &&
          minimumDistance <= HIT_RADIUS) {
        onSegmentPress?.(closestSegment, x, y);
        return;
      }

      // Clique em área vazia: limpa seleção e encaminha
      // o ponto para o Viewport.
      if (
        !closestSegment ||
        minimumDistance > HIT_RADIUS
      ) {
        clearSelection();
        onEmptyPress?.(x, y);
        return;
      }

      if (!onSegmentPress) return;

      const alreadySelected =
        selectedSegmentIds.length === 1 &&
        selectedSegmentIds[0] === closestSegment.id;

      // Segundo clique no mesmo segmento seleciona a rede.
      if (alreadySelected && !networkSelected) {
        const networkIds = getConnectedNetwork(
          closestSegment,
          segments,
        );

        setSelectedSegmentIds(networkIds);
        setNetworkSelected(true);

        onSelectionChange?.(networkIds, true);

        onSegmentPress(
          closestSegment,
          x,
          y,
        );

        return;
      }

      // Clique em segmento já pertencente à rede selecionada.
      if (
        networkSelected &&
        selectedSegmentIds.includes(closestSegment.id)
      ) {
        onSegmentPress(
          closestSegment,
          x,
          y,
        );

        return;
      }

      // Primeiro clique seleciona apenas um segmento.
      const nextSelection = [closestSegment.id];

      setSelectedSegmentIds(nextSelection);
      setNetworkSelected(false);

      onSelectionChange?.(nextSelection, false);

      onSegmentPress(
        closestSegment,
        x,
        y,
      );
    },
    [
      segments,
      drawing,
      selectedSegmentIds,
      networkSelected,
      onSegmentPress,
      onEmptyPress,
      onSelectionChange,
      clearSelection,
    ],
  );

  const tapGesture = useMemo(
    () =>
      Gesture.Tap()
        .runOnJS(true)
        .maxDistance(6)
        .onEnd((event, success) => {
          if (success) {
            runOnJS(handleTap)(
              event.x,
              event.y,
            );
          }
        }),
    [handleTap],
  );

  return (
    <GestureDetector gesture={tapGesture}>
      <View
        style={StyleSheet.absoluteFill}
        pointerEvents="box-only"
      >
        <Svg
          width={width}
          height={height}
          viewBox={`0 0 ${width} ${height}`}
          preserveAspectRatio="none"
          pointerEvents="none"
        >
          {segments.map((segment) => {
            const selected =
              selectedSegmentIds.includes(segment.id);

            const observed =
              segment.id === observedSegmentId;

            return (
              <Line
                key={segment.id}
                x1={segment.start.x}
                y1={segment.start.y}
                x2={segment.end.x}
                y2={segment.end.y}
                stroke={
                  selected
                    ? SELECTED_COLOR
                    : observed
                      ? traceColor
                      : WIRE_COLOR
                }
                strokeWidth={
                  selected
                    ? SELECTED_WIDTH
                    : WIRE_WIDTH
                }
                strokeLinecap="round"
              />
            );
          })}

          {junctions.map((junction) => (
            <Circle
              key={`${junction.x},${junction.y}`}
              cx={junction.x}
              cy={junction.y}
              r={JUNCTION_RADIUS}
              fill={WIRE_COLOR}
            />
          ))}
        </Svg>
      </View>
    </GestureDetector>
  );
}
