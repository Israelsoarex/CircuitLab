
import React, { useState } from 'react';

import {
  View,
  StyleSheet,
  LayoutChangeEvent,
} from 'react-native';

import Animated, {
  useSharedValue,
  useAnimatedStyle,
} from 'react-native-reanimated';

import {
  Gesture,
  GestureDetector,
} from 'react-native-gesture-handler';

import { useSafeAreaInsets } from 'react-native-safe-area-context';

import Grid, {
  GRID_WIDTH,
  GRID_HEIGHT,
} from './Grid';

import ComponentLayer from './ComponentLayer';
import TerminalLayer from './TerminalLayer';
import WireLayer from './WireLayer';

import {
  GRID_UNIT,
  getFootprint,
  getComponentBounds,
} from './componentGeometry';

import type {
  Point,
  CircuitComponent,
} from '../../types/circuit';

import type {
  WireSegment,
} from '../../types/wire';

import type {
  ComponentTerminal,
} from '../../core/circuit/terminalGeometry';

import { useEditorStore } from '../../stores/editorStore';
import { useCircuitStore } from '../../stores/circuitStore';
import LabelLayer, {
  type SelectedAnnotation,
} from './LabelLayer';

interface ViewportProps {
  components: CircuitComponent[];
  selectedId: string | null;

  onSelect: (id: string) => void;
  onMove: (id: string, x: number, y: number) => void;
  onBackgroundPress: () => void;

  onVisibleCenterChange: (x: number, y: number) => void;

  onWireSelectionChange?: (
    segmentIds: string[],
    networkSelected: boolean,
  ) => void;

  onWireSegmentPress?: (segment: WireSegment) => void;

  onUpdateLabelOffset: (
    componentId: string,
    kind: 'label' | 'value',
    offset: Point,
  ) => void;

  selectedAnnotation: SelectedAnnotation | null;

  onLabelSelect: (
    componentId: string,
    kind: 'label' | 'value',
  ) => void;
}

const MIN_ZOOM = 0.5;
const MAX_ZOOM = 8;

const MIN_VISIBLE_PERCENT = 0.10;
const BOTTOM_EXTRA_SPACE = 24;

const DIAL_WIDTH = 204;
const DIAL_HEIGHT = 248;
const DIAL_RIGHT = 8;
const DIAL_BOTTOM = 8;

type GridNode = {
  x: number;
  y: number;
};

function pointKey(x: number, y: number) {
  return `${x},${y}`;
}

/**
 * Retorna os limites físicos do footprint.
 * Para rotações de 90 e 270 graus, troca largura e altura.
 */
// function getComponentBounds(component: CircuitComponent) {
//   const footprint = getFootprint(component.type);

//   const rotated =
//     component.rotation === 90 ||
//     component.rotation === 270;

//   const width =
//     (rotated ? footprint.rows : footprint.columns) *
//     GRID_UNIT;

//   const height =
//     (rotated ? footprint.columns : footprint.rows) *
//     GRID_UNIT;

//   return {
//     left: component.x,
//     right: component.x + width,
//     top: component.y,
//     bottom: component.y + height,
//   };
// }


/**
 * Verifica se uma célula da grade está dentro do corpo
 * de algum componente.
 *
 * Somente os pontos exatos de início e destino são
 * liberados. Não existe mais uma região de 20 px livre.
 */
function isBlocked(
  point: Point,
  components: CircuitComponent[],
  start: Point,
  end: Point,
): boolean {
  const isStart =
    point.x === Math.round(start.x / GRID_UNIT) * GRID_UNIT &&
    point.y === Math.round(start.y / GRID_UNIT) * GRID_UNIT;

  const isEnd =
    point.x === Math.round(end.x / GRID_UNIT) * GRID_UNIT &&
    point.y === Math.round(end.y / GRID_UNIT) * GRID_UNIT;

  // Permite somente os pontos exatos de conexão.
  if (isStart || isEnd) {
    return false;
  }

  for (const component of components) {
    const bounds = getComponentBounds(component);

    const inside =
      point.x > bounds.left &&
      point.x < bounds.right &&
      point.y > bounds.top &&
      point.y < bounds.bottom;

    if (inside) {
      return true;
    }
  }

  return false;
}

/**
 * BFS na grade ortogonal.
 *
 * Cada movimento custa uma célula. O algoritmo procura
 * um caminho livre e depois remove os pontos colineares.
 */
function findGridPath(
  start: Point,
  end: Point,
  components: CircuitComponent[],
): Point[] | null {
  const startNode: GridNode = {
    x: Math.round(start.x / GRID_UNIT),
    y: Math.round(start.y / GRID_UNIT),
  };

  const endNode: GridNode = {
    x: Math.round(end.x / GRID_UNIT),
    y: Math.round(end.y / GRID_UNIT),
  };

  const startKey = pointKey(startNode.x, startNode.y);
  const endKey = pointKey(endNode.x, endNode.y);

  if (startKey === endKey) {
    return [start];
  }

  const queue: GridNode[] = [startNode];
  let queueIndex = 0;

  const visited = new Set<string>([startKey]);
  const previous = new Map<string, string>();

  const directions = [
    { x: 1, y: 0 },
    { x: -1, y: 0 },
    { x: 0, y: 1 },
    { x: 0, y: -1 },
  ];

  let found = false;

  while (queueIndex < queue.length) {
    const current = queue[queueIndex++];

    const currentKey = pointKey(
      current.x,
      current.y,
    );

    if (currentKey === endKey) {
      found = true;
      break;
    }

    for (const direction of directions) {
      const next: GridNode = {
        x: current.x + direction.x,
        y: current.y + direction.y,
      };

      const nextPoint: Point = {
        x: next.x * GRID_UNIT,
        y: next.y * GRID_UNIT,
      };

      if (
        nextPoint.x < 0 ||
        nextPoint.y < 0 ||
        nextPoint.x > GRID_WIDTH ||
        nextPoint.y > GRID_HEIGHT
      ) {
        continue;
      }

      const nextKey = pointKey(next.x, next.y);

      if (visited.has(nextKey)) continue;

      if (
        isBlocked(
          nextPoint,
          components,
          start,
          end,
        )
      ) {
        continue;
      }

      visited.add(nextKey);
      previous.set(nextKey, currentKey);
      queue.push(next);
    }
  }

  if (!found) return null;

  const path: Point[] = [];

  let currentKey = endKey;

  while (currentKey !== startKey) {
    const [x, y] = currentKey.split(',').map(Number);

    path.unshift({
      x: x * GRID_UNIT,
      y: y * GRID_UNIT,
    });

    const parent = previous.get(currentKey);

    if (!parent) return null;

    currentKey = parent;
  }

  path.unshift({
    x: startNode.x * GRID_UNIT,
    y: startNode.y * GRID_UNIT,
  });

  // Preserva apenas os pontos onde a direção muda.
  const compressed: Point[] = [];

  for (const point of path) {
    if (compressed.length < 2) {
      compressed.push(point);
      continue;
    }

    const a = compressed[compressed.length - 2];
    const b = compressed[compressed.length - 1];

    const sameHorizontal =
      a.y === b.y && b.y === point.y;

    const sameVertical =
      a.x === b.x && b.x === point.x;

    if (sameHorizontal || sameVertical) {
      compressed[compressed.length - 1] = point;
    } else {
      compressed.push(point);
    }
  }

  return compressed;
}

function getClosestPointOnSegment(
  point: Point,
  segment: WireSegment,
): Point {
  const dx = segment.end.x - segment.start.x;
  const dy = segment.end.y - segment.start.y;

  const lengthSquared = dx * dx + dy * dy;

  if (lengthSquared === 0) {
    return segment.start;
  }

  const t = Math.max(
    0,
    Math.min(
      1,
      (
        (point.x - segment.start.x) * dx +
        (point.y - segment.start.y) * dy
      ) / lengthSquared,
    ),
  );

  return {
    x: Math.round(
      (segment.start.x + t * dx) / GRID_UNIT,
    ) * GRID_UNIT,

    y: Math.round(
      (segment.start.y + t * dy) / GRID_UNIT,
    ) * GRID_UNIT,
  };
}

export default function Viewport({
  components,
  selectedId,
  selectedAnnotation,
  onSelect,
  onMove,
  onBackgroundPress,
  onVisibleCenterChange,
  onWireSelectionChange,
  onWireSegmentPress,
  onUpdateLabelOffset,
  onLabelSelect,
}: ViewportProps) {
  const insets = useSafeAreaInsets();

  const wires = useCircuitStore((state) => state.wires);
  const addWire = useCircuitStore((state) => state.addWire);

  const setActiveTool = useEditorStore(
    (state) => state.setActiveTool,
  );

  const [previewComponent, setPreviewComponent] =
    useState<{
      id: string;
      x: number;
      y: number;
    } | null>(null);

  const [pendingWirePoints, setPendingWirePoints] =
    useState<Point[]>([]);

  const [startTerminalKey, setStartTerminalKey] =
    useState<string | null>(null);

  const scale = useSharedValue(1);

  const translateX = useSharedValue(0);
  const translateY = useSharedValue(0);

  const viewportWidth = useSharedValue(0);
  const viewportHeight = useSharedValue(0);

  const bottomInset = useSharedValue(0);

  const panStartX = useSharedValue(0);
  const panStartY = useSharedValue(0);

  const initialScale = useSharedValue(1);

  const focalContentX = useSharedValue(0);
  const focalContentY = useSharedValue(0);

  const initialized = useSharedValue(false);

  const isInsideDial = (x: number, y: number) => {
    'worklet';

    const left =
      viewportWidth.value - DIAL_WIDTH - DIAL_RIGHT;

    const top =
      viewportHeight.value - DIAL_HEIGHT - DIAL_BOTTOM;

    return (
      x >= left &&
      x <= viewportWidth.value - DIAL_RIGHT &&
      y >= top &&
      y <= viewportHeight.value - DIAL_BOTTOM
    );
  };

  const reportVisibleCenter = (
    tx: number,
    ty: number,
    zoom: number,
  ) => {
    if (
      viewportWidth.value <= 0 ||
      viewportHeight.value <= 0 ||
      zoom <= 0
    ) {
      return;
    }

    const centerX =
      (viewportWidth.value / 2 - tx) / zoom;

    const centerY =
      (viewportHeight.value / 2 - ty) / zoom;

    onVisibleCenterChange(centerX, centerY);
  };

  const clampHorizontal = (
    position: number,
    viewportSize: number,
    contentSize: number,
  ) => {
    'worklet';

    const minimumVisible =
      Math.min(viewportSize, contentSize) *
      MIN_VISIBLE_PERCENT;

    const minPosition = minimumVisible - contentSize;
    const maxPosition = viewportSize - minimumVisible;

    return Math.max(
      minPosition,
      Math.min(maxPosition, position),
    );
  };

  const clampVertical = (
    position: number,
    viewportSize: number,
    contentSize: number,
    bottomSpace: number,
  ) => {
    'worklet';

    const usableHeight = Math.max(
      1,
      viewportSize - bottomSpace,
    );

    const minimumVisible =
      Math.min(usableHeight, contentSize) *
      MIN_VISIBLE_PERCENT;

    const minPosition = minimumVisible - contentSize;
    const maxPosition = usableHeight - minimumVisible;

    return Math.max(
      minPosition,
      Math.min(maxPosition, position),
    );
  };

  const applyLimits = (
    x: number,
    y: number,
    zoom: number,
  ) => {
    'worklet';

    const contentWidth = GRID_WIDTH * zoom;
    const contentHeight = GRID_HEIGHT * zoom;

    const bottomSpace =
      bottomInset.value + BOTTOM_EXTRA_SPACE;

    return {
      x: clampHorizontal(
        x,
        viewportWidth.value,
        contentWidth,
      ),

      y: clampVertical(
        y,
        viewportHeight.value,
        contentHeight,
        bottomSpace,
      ),
    };
  };

  const handleLayout = (event: LayoutChangeEvent) => {
    const { width, height } = event.nativeEvent.layout;

    viewportWidth.value = width;
    viewportHeight.value = height;
    bottomInset.value = insets.bottom;

    if (!initialized.value) {
      const initial = applyLimits(
        (width - GRID_WIDTH * scale.value) / 2,
        (height - GRID_HEIGHT * scale.value) / 2,
        scale.value,
      );

      translateX.value = initial.x;
      translateY.value = initial.y;

      initialized.value = true;

      reportVisibleCenter(
        initial.x,
        initial.y,
        scale.value,
      );
    }
  };

  const snapPoint = (point: Point): Point => ({
    x: Math.max(
      0,
      Math.min(
        GRID_WIDTH,
        Math.round(point.x / GRID_UNIT) * GRID_UNIT,
      ),
    ),

    y: Math.max(
      0,
      Math.min(
        GRID_HEIGHT,
        Math.round(point.y / GRID_UNIT) * GRID_UNIT,
      ),
    ),
  });

  /**
   * Recebe coordenadas no espaço da grade.
   * Não converter novamente usando translateX/translateY.
   */
  const appendRoutedPoint = (
    current: Point[],
    target: Point,
  ): Point[] | null => {
    if (current.length === 0) {
      return [target];
    }

    const last = current[current.length - 1];

    if (
      last.x === target.x &&
      last.y === target.y
    ) {
      return current;
    }

    const path = findGridPath(
      last,
      target,
      components,
    );

    if (!path) return null;

    return [
      ...current,
      ...path.slice(1),
    ];
  };

  const finishWire = (destination: Point) => {
    if (pendingWirePoints.length === 0) return;

    const finalPoints = appendRoutedPoint(
      pendingWirePoints,
      snapPoint(destination),
    );

    // Se não encontrou caminho livre, mantém o desenho
    // pendente para o usuário escolher outro destino.
    if (!finalPoints) return;

    if (finalPoints.length >= 2) {
      addWire({
        points: finalPoints,
      });
    }

    setPendingWirePoints([]);
    setStartTerminalKey(null);
    setActiveTool('select');
  };

  const cancelPendingWire = () => {
    setPendingWirePoints([]);
    setStartTerminalKey(null);
    setActiveTool('select');
  };

  const handlePreviewMove = (
    id: string,
    x: number,
    y: number,
  ) => {
    setPreviewComponent({ id, x, y });
  };

  const handleTerminalPress = (
    terminal: ComponentTerminal,
  ) => {
    const key =
      `${terminal.componentId}:${terminal.terminalId}`;

    const terminalPoint = snapPoint(terminal);

    // Primeiro terminal inicia o fio.
    if (pendingWirePoints.length === 0) {
      setPendingWirePoints([terminalPoint]);
      setStartTerminalKey(key);
      setActiveTool('wire');

      onBackgroundPress();

      return;
    }

    // Não conecta o terminal nele mesmo.
    if (key === startTerminalKey) return;

    // Segundo terminal finaliza.
    finishWire(terminalPoint);
  };

  /**
   * Clique vazio na grade.
   *
   * O WireLayer já entrega x/y em coordenadas da grade.
   * Não usar screenToCircuit aqui.
   */
  const handleWorkspaceTap = (
    localX: number,
    localY: number,
  ) => {
    onBackgroundPress();

    if (pendingWirePoints.length === 0) {
      return;
    }

    const target = snapPoint({
      x: localX,
      y: localY,
    });

    setPendingWirePoints((current) => {
      const next = appendRoutedPoint(current, target);

      return next ?? current;
    });
  };

  /**
   * Clique em fio existente.
   *
   * Se houver desenho pendente, conecta ao ponto mais
   * próximo do segmento. Caso contrário, é seleção normal.
   */
  const handleWireSegmentPress = (
    segment: WireSegment,
    localX?: number,
    localY?: number,
  ) => {
    if (pendingWirePoints.length > 0) {
      const target =
        localX !== undefined && localY !== undefined
          ? snapPoint({ x: localX, y: localY })
          : segment.start;

      const connectionPoint = getClosestPointOnSegment(
        target,
        segment,
      );

      finishWire(connectionPoint);

      return;
    }

    onWireSegmentPress?.(segment);
  };

  const handleComponentSelect = (id: string) => {
    if (pendingWirePoints.length > 0) {
      cancelPendingWire();
    }

    onSelect(id);
  };

  const panGesture = Gesture.Pan()
    .runOnJS(true)
    .maxPointers(1)
    .minDistance(8)
    .onTouchesDown((event, manager) => {
      const touch = event.allTouches[0];

      if (touch && isInsideDial(touch.x, touch.y)) {
        manager.fail();
      }
    })
    .onStart(() => {
      panStartX.value = translateX.value;
      panStartY.value = translateY.value;
    })
    .onUpdate((event) => {
      const next = applyLimits(
        panStartX.value + event.translationX,
        panStartY.value + event.translationY,
        scale.value,
      );

      translateX.value = next.x;
      translateY.value = next.y;

      reportVisibleCenter(
        next.x,
        next.y,
        scale.value,
      );
    });

  /**
   * Este gesto permanece disponível para os gestos
   * filhos de componentes e terminais.
   *
   * O clique vazio é tratado pelo WireLayer, evitando
   * que o mesmo toque gere dois waypoints.
   */
  const tapGesture = Gesture.Tap()
    .runOnJS(true)
    .maxDuration(250)
    .maxDistance(5)
    .onTouchesDown((event, manager) => {
      const touch = event.allTouches[0];

      if (touch && isInsideDial(touch.x, touch.y)) {
        manager.fail();
      }
    });

  const pinchGesture = Gesture.Pinch()
    .runOnJS(true)
    .onStart((event) => {
      initialScale.value = scale.value;

      focalContentX.value =
        (event.focalX - translateX.value) /
        scale.value;

      focalContentY.value =
        (event.focalY - translateY.value) /
        scale.value;
    })
    .onUpdate((event) => {
      const nextScale = Math.max(
        MIN_ZOOM,
        Math.min(
          MAX_ZOOM,
          initialScale.value * event.scale,
        ),
      );

      const desiredX =
        event.focalX -
        focalContentX.value * nextScale;

      const desiredY =
        event.focalY -
        focalContentY.value * nextScale;

      const next = applyLimits(
        desiredX,
        desiredY,
        nextScale,
      );

      scale.value = nextScale;
      translateX.value = next.x;
      translateY.value = next.y;

      reportVisibleCenter(
        next.x,
        next.y,
        nextScale,
      );
    });

  const backgroundGesture = Gesture.Race(
    panGesture,
    tapGesture,
  );

  const gestures = Gesture.Simultaneous(
    backgroundGesture,
    pinchGesture,
  );

  const translationStyle = useAnimatedStyle(() => ({
    transform: [
      { translateX: translateX.value },
      { translateY: translateY.value },
    ],
  }));

  const zoomStyle = useAnimatedStyle(() => ({
    transform: [
      { scale: scale.value },
    ],
    transformOrigin: 'top left',
  }));

  const renderedWires =
    pendingWirePoints.length > 1
      ? [
        ...wires,
        {
          id: '__preview_wire__',
          points: pendingWirePoints,
        },
      ]
      : wires;

  const terminalComponents = previewComponent
    ? components.map((component) =>
      component.id === previewComponent.id
        ? {
          ...component,
          x: previewComponent.x,
          y: previewComponent.y,
        }
        : component,
    )
    : components;

  return (
    <View style={styles.container}>
      <GestureDetector gesture={gestures}>
        <View
          style={styles.workspace}
          onLayout={handleLayout}
        >
          <Animated.View
            style={[
              styles.gridContainer,
              translationStyle,
            ]}
          >
            <Animated.View
              style={[
                styles.zoomContainer,
                zoomStyle,
              ]}
            >
              <Grid zoom={scale} />

              <WireLayer
                wires={renderedWires}
                width={GRID_WIDTH}
                height={GRID_HEIGHT}
                drawing={pendingWirePoints.length > 0}
                traceColor="#35D6FF"
                onEmptyPress={handleWorkspaceTap}
                onSegmentPress={handleWireSegmentPress}
                onSelectionChange={onWireSelectionChange}
              />

              <ComponentLayer
                components={components}
                selectedId={selectedId}
                scale={scale}
                parentPanGesture={panGesture}
                parentTapGesture={tapGesture}
                onSelect={handleComponentSelect}
                onMove={onMove}
                onPreviewMove={handlePreviewMove}
              />
              <LabelLayer
                components={terminalComponents}
                scale={scale}
                parentPanGesture={panGesture}
                parentTapGesture={tapGesture}
                selectedAnnotation={selectedAnnotation}
                onUpdateOffset={onUpdateLabelOffset}
                onLabelSelect={onLabelSelect}
              />
              <TerminalLayer
                components={terminalComponents}
                activeTerminalKey={startTerminalKey}
                parentPanGesture={panGesture}
                parentTapGesture={tapGesture}
                onTerminalPress={handleTerminalPress}
              />
            </Animated.View>
          </Animated.View>
        </View>
      </GestureDetector>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: '#080F19',
  },

  workspace: {
    flex: 1,
    overflow: 'hidden',
    backgroundColor: '#080F19',
  },

  gridContainer: {
    position: 'absolute',
    left: 0,
    top: 0,
    width: GRID_WIDTH,
    height: GRID_HEIGHT,
  },

  zoomContainer: {
    width: GRID_WIDTH,
    height: GRID_HEIGHT,
    position: 'relative',
  },
});
