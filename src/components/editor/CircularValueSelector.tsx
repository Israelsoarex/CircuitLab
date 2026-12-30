
import React, {
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
} from 'react';

import {
  View,
  Text,
  Pressable,
  StyleSheet,
  PanResponder,
  Modal,
  TextInput,
  ScrollView,
  KeyboardAvoidingView,
  Platform,
} from 'react-native';

import Animated, {
  useSharedValue,
  useAnimatedStyle,
} from 'react-native-reanimated';

import Svg, { Circle, Line, Polygon } from 'react-native-svg';

import type { ElectricalParameter } from '../../types/circuit';

interface Props {
  parameter: ElectricalParameter;
  onChange: (parameter: ElectricalParameter) => void;
}

const SIZE = 204;
const CENTER = SIZE / 2;
const TAU = Math.PI * 2;

const MANTISSA_STEPS = 900;
const LOG_STEP_ANGLE = TAU / MANTISSA_STEPS;

const ROTATION_SENSITIVITY = 1;
const DRAG_THRESHOLD = 3;

const RANGES: Record<string, { min: number; max: number }> = {
  resistance: { min: 1e-6, max: 1e9 },
  capacitance: { min: 1e-15, max: 1e3 },
  inductance: { min: 1e-12, max: 1e6 },
  frequency: { min: 1, max: 1e9 },
  current: { min: 1e-9, max: 1e6 },
  voltage: { min: 1e-6, max: 1e9 },
};

const SUFFIX: Record<string, string> = {
  resistance: 'Ω',
  capacitance: 'F',
  inductance: 'H',
  voltage: 'V',
  current: 'A',
  frequency: 'Hz',
};

const PREFIXES = [
  { value: 1e9, prefix: 'G' },
  { value: 1e6, prefix: 'M' },
  { value: 1e3, prefix: 'k' },
  { value: 1, prefix: '' },
  { value: 1e-3, prefix: 'm' },
  { value: 1e-6, prefix: 'µ' },
  { value: 1e-9, prefix: 'n' },
  { value: 1e-12, prefix: 'p' },
  { value: 1e-15, prefix: 'f' },
];

function clamp(value: number, min: number, max: number) {
  return Math.max(min, Math.min(max, value));
}

function normalizeAngle(value: number) {
  while (value > Math.PI) value -= TAU;
  while (value < -Math.PI) value += TAU;
  return value;
}

function isSigned(parameter: ElectricalParameter) {
  return (
    parameter.dimension === 'voltage' &&
    (parameter.key === 'offset' || parameter.key === 'voltage')
  );
}

function isZeroBased(parameter: ElectricalParameter) {
  return parameter.key === 'amplitude';
}

function getRange(parameter: ElectricalParameter) {
  if (parameter.dimension === 'duty_cycle') {
    return { min: 0, max: 1 };
  }

  if (parameter.dimension === 'phase') {
    return { min: -36000, max: 36000 };
  }

  if (isSigned(parameter)) {
    return { min: -1e9, max: 1e9 };
  }

  if (isZeroBased(parameter)) {
    return { min: 0, max: 1e9 };
  }

  return RANGES[parameter.dimension] ?? {
    min: 1e-6,
    max: 1e9,
  };
}

function getBaseExponent(parameter: ElectricalParameter) {
  const minimum = RANGES[parameter.dimension]?.min ?? 1e-6;
  return Math.floor(Math.log10(minimum));
}

function magnitudeAt(index: number, baseExponent: number) {
  const safeIndex = Math.max(0, Math.floor(index));

  const decade = Math.floor(safeIndex / MANTISSA_STEPS);
  const stepInDecade = safeIndex % MANTISSA_STEPS;

  const mantissa = 1 + stepInDecade / 100;

  return mantissa * Math.pow(10, baseExponent + decade);
}

function getMaximumMagnitudeIndex(parameter: ElectricalParameter) {
  const range = getRange(parameter);
  const base = getBaseExponent(parameter);

  for (let i = 0; i < 30000; i++) {
    if (magnitudeAt(i, base) >= range.max) {
      return i;
    }
  }

  return 29999;
}

function getIndexBounds(parameter: ElectricalParameter) {
  if (parameter.dimension === 'phase') {
    return { min: -36000, max: 36000 };
  }

  if (parameter.dimension === 'duty_cycle') {
    return { min: 0, max: 100 };
  }

  const maxMagnitude = getMaximumMagnitudeIndex(parameter);

  if (isSigned(parameter)) {
    return {
      min: -(maxMagnitude + 1),
      max: maxMagnitude + 1,
    };
  }

  if (isZeroBased(parameter)) {
    return {
      min: 0,
      max: maxMagnitude + 1,
    };
  }

  return {
    min: 0,
    max: maxMagnitude,
  };
}

function nearestMagnitudeIndex(
  value: number,
  parameter: ElectricalParameter,
) {
  const base = getBaseExponent(parameter);
  const maximum = getMaximumMagnitudeIndex(parameter);

  if (!Number.isFinite(value) || value <= 0) return 0;

  let bestIndex = 0;
  let bestDistance = Infinity;

  for (let i = 0; i <= maximum; i++) {
    const candidate = magnitudeAt(i, base);
    const distance = Math.abs(candidate - value);

    if (distance < bestDistance) {
      bestDistance = distance;
      bestIndex = i;
    }
  }

  return bestIndex;
}

function indexFromValue(
  value: number,
  parameter: ElectricalParameter,
) {
  if (parameter.dimension === 'phase') {
    return Math.round(value);
  }

  if (parameter.dimension === 'duty_cycle') {
    return Math.round(value * 100);
  }

  if (isSigned(parameter)) {
    if (value === 0) return 0;

    const magnitudeIndex = nearestMagnitudeIndex(
      Math.abs(value),
      parameter,
    );

    return value < 0
      ? -(magnitudeIndex + 1)
      : magnitudeIndex + 1;
  }

  if (isZeroBased(parameter)) {
    if (value <= 0) return 0;
    return nearestMagnitudeIndex(value, parameter) + 1;
  }

  return nearestMagnitudeIndex(value, parameter);
}

function valueFromIndex(
  index: number,
  parameter: ElectricalParameter,
) {
  const bounds = getIndexBounds(parameter);

  const safeIndex = clamp(
    Math.round(index),
    bounds.min,
    bounds.max,
  );

  if (parameter.dimension === 'phase') {
    return safeIndex;
  }

  if (parameter.dimension === 'duty_cycle') {
    return safeIndex / 100;
  }

  const base = getBaseExponent(parameter);

  if (isSigned(parameter)) {
    if (safeIndex === 0) return 0;

    const magnitude = magnitudeAt(
      Math.abs(safeIndex) - 1,
      base,
    );

    return safeIndex < 0 ? -magnitude : magnitude;
  }

  if (isZeroBased(parameter)) {
    if (safeIndex === 0) return 0;
    return magnitudeAt(safeIndex - 1, base);
  }

  return magnitudeAt(safeIndex, base);
}

function formatValue(
  value: number,
  parameter: ElectricalParameter,
) {
  if (!Number.isFinite(value)) return '0';

  if (parameter.dimension === 'phase') {
    return `${Number(value.toFixed(2))}°`;
  }

  if (parameter.dimension === 'duty_cycle') {
    return `${Number((value * 100).toFixed(2))}%`;
  }

  if (value === 0) {
    return `0 ${SUFFIX[parameter.dimension] ?? ''}`;
  }

  const absolute = Math.abs(value);
  const unit = SUFFIX[parameter.dimension] ?? '';

  const prefix =
    PREFIXES.find((item) => absolute >= item.value) ??
    PREFIXES[PREFIXES.length - 1];

  const displayed = value / prefix.value;
  const rounded = Number(displayed.toFixed(2));

  return `${rounded} ${prefix.prefix}${unit}`;
}

function getInitialPrefix(value: number) {
  const absolute = Math.abs(value);

  return (
    PREFIXES.find((item) => absolute >= item.value)?.value ??
    1e-15
  );
}

function initialIndex(parameter: ElectricalParameter) {
  return indexFromValue(parameter.siValue, parameter);
}

function rotationFromIndex(index: number) {
  const normalizedIndex =
    ((index % MANTISSA_STEPS) + MANTISSA_STEPS) %
    MANTISSA_STEPS;

  return normalizedIndex * LOG_STEP_ANGLE;
}

export function formatParameter(parameter: ElectricalParameter) {
  return formatValue(parameter.siValue, parameter);
}

type GestureDebug = {
  captureAttempts: number;
  capturesAccepted: number;
  moves: number;
  firstDistance: number;
  minDistance: number;
  maxDistance: number;
  firstAngle: number;
  lastAngle: number;
  firstRotation: number;
  lastRotation: number;
  lastDelta: number;
  terminated: boolean;
  loggedRejectedCapture: boolean;
};

const createGestureDebug = (): GestureDebug => ({
  captureAttempts: 0,
  capturesAccepted: 0,
  moves: 0,
  firstDistance: 0,
  minDistance: Infinity,
  maxDistance: 0,
  firstAngle: 0,
  lastAngle: 0,
  firstRotation: 0,
  lastRotation: 0,
  lastDelta: 0,
  terminated: false,
  loggedRejectedCapture: false,
});

export default function CircularValueSelector({
  parameter,
  onChange,
}: Props) {
  const [editorVisible, setEditorVisible] = useState(false);
  const [editText, setEditText] = useState('0');
  const [editPrefix, setEditPrefix] = useState(1);

  const [displaySIValue, setDisplaySIValue] = useState(
    parameter.siValue,
  );

  const indexRef = useRef(initialIndex(parameter));

  const rotation = useSharedValue(
    rotationFromIndex(initialIndex(parameter)),
  );

  const animatedPointerStyle = useAnimatedStyle(() => ({
    transform: [
      {
        rotate: `${rotation.value}rad`,
      },
    ],
  }));

  const rotationRef = useRef(
    rotationFromIndex(initialIndex(parameter)),
  );

  const lastFingerAngle = useRef<number | null>(null);
  const accumulatedAngle = useRef(0);

  const initialTouchPosition = useRef({
    x: 0,
    y: 0,
    valid: false,
  });

  const containerRef = useRef<React.ElementRef<typeof View>>(null);
  const centerOnScreen = useRef({ x: 0, y: 0 });

  const debugGesture = useRef<GestureDebug>(createGestureDebug());

  const parameterRef = useRef(parameter);
  const callbackRef = useRef(onChange);
  const lastParameterKey = useRef(parameter.key);

  parameterRef.current = parameter;
  callbackRef.current = onChange;

  const measureCenter = useCallback(() => {
    requestAnimationFrame(() => {
      containerRef.current?.measureInWindow(
        (x: number, y: number, width: number, height: number) => {
          centerOnScreen.current = {
            x: x + width / 2,
            y: y + height / 2 - 22,
          };
        },
      );
    });
  }, []);

  useEffect(() => {
    measureCenter();
  }, [measureCenter]);

  useEffect(() => {
    const next = initialIndex(parameter);

    if (lastParameterKey.current === parameter.key) return;

    lastParameterKey.current = parameter.key;

    const nextRotation = rotationFromIndex(next);

    indexRef.current = next;
    setDisplaySIValue(parameter.siValue);

    rotationRef.current = nextRotation;
    rotation.value = nextRotation;

    accumulatedAngle.current = 0;
    lastFingerAngle.current = null;
  }, [parameter.key, parameter.siValue, rotation]);

  useEffect(() => {
    setDisplaySIValue(parameter.siValue);
  }, [parameter.siValue]);

  const commit = useCallback((requestedIndex: number) => {
    const current = parameterRef.current;
    const bounds = getIndexBounds(current);

    const nextIndex = clamp(
      Math.round(requestedIndex),
      bounds.min,
      bounds.max,
    );

    if (nextIndex === indexRef.current) return false;

    indexRef.current = nextIndex;

    const nextValue = valueFromIndex(nextIndex, current);

    setDisplaySIValue(nextValue);

    callbackRef.current({
      ...current,
      siValue: nextValue,
    });

    return true;
  }, []);

  const getStepAngle = (current: ElectricalParameter) => {
    if (current.dimension === 'phase') return TAU / 360;
    if (current.dimension === 'duty_cycle') return TAU / 100;

    return LOG_STEP_ANGLE;
  };

  const getFingerAngle = (pageX: number, pageY: number) => {
    const center = centerOnScreen.current;

    return Math.atan2(
      pageY - center.y,
      pageX - center.x,
    );
  };

  const getLocalDistance = (pageX: number, pageY: number) => {
    const center = centerOnScreen.current;

    const dx = pageX - center.x;
    const dy = pageY - center.y;

    return Math.sqrt(dx * dx + dy * dy);
  };

  // O ponteiro gira continuamente.
  // O valor elétrico muda somente quando um passo é completado.
  const applyFingerAngle = useCallback(
    (currentAngle: number) => {
      if (lastFingerAngle.current === null) return;

      const current = parameterRef.current;

      const delta = normalizeAngle(
        currentAngle - lastFingerAngle.current,
      );

      lastFingerAngle.current = currentAngle;

      // Atualização visual imediata, sem depender de setState.
      const nextRotation =
        rotation.value + delta * ROTATION_SENSITIVITY;

      rotation.value = nextRotation;
      rotationRef.current = nextRotation;

      // Acumula o movimento angular.
      accumulatedAngle.current +=
        delta * ROTATION_SENSITIVITY;

      const stepAngle = getStepAngle(current);

      const steps = Math.trunc(
        accumulatedAngle.current / stepAngle,
      );

      if (steps === 0) return;

      accumulatedAngle.current -= steps * stepAngle;

      const bounds = getIndexBounds(current);
      const nextIndex = indexRef.current + steps;

      const clampedIndex = clamp(
        nextIndex,
        bounds.min,
        bounds.max,
      );

      if (clampedIndex !== nextIndex) {
        accumulatedAngle.current = 0;
      }

      commit(clampedIndex);
    },
    [commit, rotation],
  );

  const printGestureSummary = useCallback(() => {
    const debug = debugGesture.current;

    console.log(
      '[ROULETA][RESUMO]',
      JSON.stringify({
        captureAttempts: debug.captureAttempts,
        capturesAccepted: debug.capturesAccepted,
        moves: debug.moves,
        firstDistance: Number(debug.firstDistance.toFixed(2)),
        minDistance: Number(
          (Number.isFinite(debug.minDistance)
            ? debug.minDistance
            : 0
          ).toFixed(2),
        ),
        maxDistance: Number(debug.maxDistance.toFixed(2)),
        firstAngle: Number(debug.firstAngle.toFixed(4)),
        lastAngle: Number(debug.lastAngle.toFixed(4)),
        lastDelta: Number(debug.lastDelta.toFixed(4)),
        firstRotation: Number(debug.firstRotation.toFixed(4)),
        lastRotation: Number(debug.lastRotation.toFixed(4)),
        rotationChange: Number(
          (debug.lastRotation - debug.firstRotation).toFixed(4),
        ),
        terminated: debug.terminated,
      }),
    );

    debugGesture.current = createGestureDebug();
  }, []);

  const panResponder = useMemo(
    () =>
      PanResponder.create({
        onStartShouldSetPanResponder: () => false,

        onStartShouldSetPanResponderCapture: (event) => {
          const pageX = event.nativeEvent.pageX;
          const pageY = event.nativeEvent.pageY;

          const distance = getLocalDistance(pageX, pageY);

          initialTouchPosition.current = {
            x: pageX,
            y: pageY,
            valid: distance >= 35 && distance <= 150,
          };

          return false;
        },

        onMoveShouldSetPanResponderCapture: (event, gestureState) => {
          const moved =
            Math.abs(gestureState.dx) > DRAG_THRESHOLD ||
            Math.abs(gestureState.dy) > DRAG_THRESHOLD;

          if (!moved) return false;

          debugGesture.current.captureAttempts++;

          const accepted = initialTouchPosition.current.valid;

          if (accepted) {
            debugGesture.current.capturesAccepted++;
          } else if (!debugGesture.current.loggedRejectedCapture) {
            debugGesture.current.loggedRejectedCapture = true;

            console.log(
              '[ROULETA][CAPTURE_REJEITADO]',
              JSON.stringify({
                startX: Number(initialTouchPosition.current.x.toFixed(1)),
                startY: Number(initialTouchPosition.current.y.toFixed(1)),
                currentX: Number(event.nativeEvent.pageX.toFixed(1)),
                currentY: Number(event.nativeEvent.pageY.toFixed(1)),
                startDistance: Number(
                  getLocalDistance(
                    initialTouchPosition.current.x,
                    initialTouchPosition.current.y,
                  ).toFixed(2),
                ),
                valid: accepted,
              }),
            );
          }

          return accepted;
        },

        onPanResponderGrant: (event) => {
          const pageX = event.nativeEvent.pageX;
          const pageY = event.nativeEvent.pageY;

          const angle = getFingerAngle(pageX, pageY);
          const distance = getLocalDistance(pageX, pageY);

          const debug = debugGesture.current;

          debug.moves = 0;
          debug.firstDistance = distance;
          debug.minDistance = distance;
          debug.maxDistance = distance;
          debug.firstAngle = angle;
          debug.lastAngle = angle;
          debug.firstRotation = rotationRef.current;
          debug.lastRotation = rotationRef.current;
          debug.lastDelta = 0;
          debug.terminated = false;

          lastFingerAngle.current = angle;
          accumulatedAngle.current = 0;
        },

        onPanResponderMove: (event) => {
          const pageX = event.nativeEvent.pageX;
          const pageY = event.nativeEvent.pageY;

          const angle = getFingerAngle(pageX, pageY);
          const distance = getLocalDistance(pageX, pageY);

          const debug = debugGesture.current;

          debug.moves++;
          debug.minDistance = Math.min(debug.minDistance, distance);
          debug.maxDistance = Math.max(debug.maxDistance, distance);
          debug.lastAngle = angle;

          const previousAngle = lastFingerAngle.current;

          if (previousAngle !== null) {
            debug.lastDelta = normalizeAngle(
              angle - previousAngle,
            );
          }

          applyFingerAngle(angle);

          debug.lastRotation = rotationRef.current;
        },

        onPanResponderRelease: () => {
          printGestureSummary();

          initialTouchPosition.current.valid = false;
          lastFingerAngle.current = null;
          accumulatedAngle.current = 0;
        },

        onPanResponderTerminate: () => {
          debugGesture.current.terminated = true;

          printGestureSummary();

          initialTouchPosition.current.valid = false;
          lastFingerAngle.current = null;
          accumulatedAngle.current = 0;
        },

        onPanResponderTerminationRequest: () => false,
      }),
    [applyFingerAngle, printGestureSummary],
  );

  const selectDigit = (digit: number) => {
    const current = parameterRef.current;

    if (digit < 1 || digit > 9) return;

    if (
      current.dimension === 'phase' ||
      current.dimension === 'duty_cycle'
    ) {
      return;
    }

    const range = getRange(current);
    const bounds = getIndexBounds(current);

    const currentValue = Math.abs(current.siValue);
    const base = getBaseExponent(current);

    const safeValue =
      currentValue > 0 && Number.isFinite(currentValue)
        ? currentValue
        : Math.pow(10, base);

    const currentExponent = Math.floor(
      Math.log10(safeValue),
    );

    const minimumMagnitude =
      RANGES[current.dimension]?.min ?? 1e-6;

    let bestIndex = indexRef.current;
    let bestDistance = Infinity;

    for (
      let exponent = currentExponent - 1;
      exponent <= currentExponent + 1;
      exponent++
    ) {
      const candidate = digit * Math.pow(10, exponent);

      if (
        candidate < minimumMagnitude ||
        candidate > range.max
      ) {
        continue;
      }

      const distance = Math.abs(
        Math.log10(candidate / safeValue),
      );

      if (distance < bestDistance) {
        bestDistance = distance;

        const decade = exponent - base;

        bestIndex =
          decade * MANTISSA_STEPS +
          (digit - 1) * 100;
      }
    }

    if (isSigned(current) && current.siValue < 0) {
      bestIndex = -(bestIndex + 1);
    } else if (isSigned(current)) {
      bestIndex += 1;
    } else if (isZeroBased(current)) {
      bestIndex += 1;
    }

    const nextIndex = clamp(
      bestIndex,
      bounds.min,
      bounds.max,
    );

    commit(nextIndex);

    const nextRotation = (digit - 1) * (TAU / 9);

    rotationRef.current = nextRotation;
    rotation.value = nextRotation;

    accumulatedAngle.current = 0;
    lastFingerAngle.current = null;
  };

  const changeOneStep = (direction: -1 | 1) => {
    const current = parameterRef.current;
    const bounds = getIndexBounds(current);

    const nextIndex = clamp(
      indexRef.current + direction,
      bounds.min,
      bounds.max,
    );

    if (nextIndex === indexRef.current) return;

    commit(nextIndex);

    const nextRotation = rotationFromIndex(nextIndex);

    rotationRef.current = nextRotation;
    rotation.value = nextRotation;

    accumulatedAngle.current = 0;
  };

  const openValueEditor = () => {
    const current = parameterRef.current;

    const isDutyCycle =
      current.dimension === 'duty_cycle';

    const isLinear =
      current.dimension === 'phase' || isDutyCycle;

    const prefix = isLinear
      ? 1
      : getInitialPrefix(current.siValue);

    const displayed = isDutyCycle
      ? current.siValue * 100
      : isLinear
        ? current.siValue
        : current.siValue / prefix;

    setEditText(
      Number.isFinite(displayed)
        ? String(Number(displayed.toPrecision(8)))
        : '0',
    );

    setEditPrefix(prefix);
    setEditorVisible(true);
  };

  const applyManualValue = () => {
    const current = parameterRef.current;

    const normalizedText = editText
      .trim()
      .replace(',', '.');

    const numericValue = Number(normalizedText);

    if (!Number.isFinite(numericValue)) return;

    const siValue =
      current.dimension === 'phase'
        ? numericValue
        : current.dimension === 'duty_cycle'
          ? numericValue / 100
          : numericValue * editPrefix;

    const range = getRange(current);

    const safeValue = clamp(
      siValue,
      range.min,
      range.max,
    );

    const nextParameter = {
      ...current,
      siValue: safeValue,
    };

    const nextIndex = indexFromValue(
      safeValue,
      current,
    );

    indexRef.current = nextIndex;

    setDisplaySIValue(safeValue);

    const nextRotation = rotationFromIndex(nextIndex);

    rotationRef.current = nextRotation;
    rotation.value = nextRotation;

    accumulatedAngle.current = 0;
    lastFingerAngle.current = null;

    callbackRef.current(nextParameter);

    setEditorVisible(false);
  };

  const numberLabels = Array.from(
    { length: 9 },
    (_, i) => {
      const angle = (i / 9) * TAU - Math.PI / 2;
      const radius = 78;

      return {
        value: i + 1,
        x: CENTER + Math.cos(angle) * radius - 14,
        y: CENTER + Math.sin(angle) * radius - 14,
      };
    },
  );

  const displayedValue = formatValue(
    displaySIValue,
    parameter,
  );

  const isLinear =
    parameter.dimension === 'phase' ||
    parameter.dimension === 'duty_cycle';

  const previewNumber = Number(
    editText.replace(',', '.'),
  );

  const previewSI =
    parameter.dimension === 'duty_cycle'
      ? previewNumber / 100
      : parameter.dimension === 'phase'
        ? previewNumber
        : previewNumber * editPrefix;

  return (
    <View
      ref={containerRef}
      collapsable={false}
      onLayout={measureCenter}
      style={styles.container}
      {...panResponder.panHandlers}
    >
      <View style={styles.dialGesture} pointerEvents="none">
        <Svg
          width={SIZE}
          height={SIZE}
          viewBox={`0 0 ${SIZE} ${SIZE}`}
          style={StyleSheet.absoluteFill}
        >
          <Circle
            cx={CENTER}
            cy={CENTER}
            r={91}
            fill="rgba(12,24,39,0.90)"
            stroke="rgba(135,170,205,0.85)"
            strokeWidth={2}
          />

          {Array.from({ length: 36 }, (_, i) => {
            const angle = (i / 36) * TAU - Math.PI / 2;
            const major = i % 4 === 0;

            const r1 = major ? 77 : 83;
            const r2 = 88;

            return (
              <Line
                key={i}
                x1={CENTER + Math.cos(angle) * r1}
                y1={CENTER + Math.sin(angle) * r1}
                x2={CENTER + Math.cos(angle) * r2}
                y2={CENTER + Math.sin(angle) * r2}
                stroke="#B9D4EE"
                strokeWidth={major ? 2 : 1}
                opacity={major ? 0.9 : 0.4}
                strokeLinecap="round"
              />
            );
          })}
        </Svg>
      </View>

      <View
        pointerEvents="box-none"
        style={StyleSheet.absoluteFill}
      >
        {numberLabels.map((item) => (
          <Pressable
            key={item.value}
            onPress={() => selectDigit(item.value)}
            hitSlop={5}
            style={[
              styles.numberButton,
              {
                left: item.x,
                top: item.y,
              },
            ]}
          >
            <Text style={styles.number}>
              {item.value}
            </Text>
          </Pressable>
        ))}
      </View>

      <Animated.View
        pointerEvents="none"
        style={[
          styles.rotatingLayer,
          animatedPointerStyle,
        ]}
      >
        <Svg
          width={SIZE}
          height={SIZE}
          viewBox={`0 0 ${SIZE} ${SIZE}`}
        >
          <Line
            x1={CENTER}
            y1={CENTER + 5}
            x2={CENTER}
            y2={CENTER - 68}
            stroke="#FFD43B"
            strokeWidth={4}
            strokeLinecap="round"
          />

          <Polygon
            points={`
              ${CENTER},${CENTER - 88}
              ${CENTER - 10},${CENTER - 65}
              ${CENTER + 10},${CENTER - 65}
            `}
            fill="#FFD43B"
          />

          <Circle
            cx={CENTER}
            cy={CENTER}
            r={5}
            fill="#FFD43B"
          />
        </Svg>
      </Animated.View>

      <Pressable
        onPress={openValueEditor}
        style={styles.center}
      >
        <Text
          style={styles.value}
          numberOfLines={1}
          adjustsFontSizeToFit
        >
          {displayedValue}
        </Text>

        <Text style={styles.name} numberOfLines={1}>
          {parameter.name}
        </Text>

        <Text style={styles.editHint}>
          EDITAR
        </Text>
      </Pressable>

      <View style={styles.stepControls}>
        <Pressable
          style={styles.stepButton}
          onPress={() => changeOneStep(-1)}
          hitSlop={5}
        >
          <Text style={styles.stepText}>−</Text>
        </Pressable>

        <Text style={styles.stepLabel}>
          AJUSTE FINO
        </Text>

        <Pressable
          style={styles.stepButton}
          onPress={() => changeOneStep(1)}
          hitSlop={5}
        >
          <Text style={styles.stepText}>+</Text>
        </Pressable>
      </View>

      <Modal
        visible={editorVisible}
        transparent
        animationType="fade"
        statusBarTranslucent
        onRequestClose={() => setEditorVisible(false)}
      >
        <KeyboardAvoidingView
          style={styles.modalOverlay}
          behavior={Platform.OS === 'ios' ? 'padding' : undefined}
        >
          <View style={styles.modalCard}>
            <Text style={styles.modalTitle}>
              Ajustar {parameter.name}
            </Text>

            <Text style={styles.modalSubtitle}>
              Informe o valor desejado.
            </Text>

            <View style={styles.inputRow}>
              <TextInput
                value={editText}
                onChangeText={setEditText}
                keyboardType="decimal-pad"
                selectTextOnFocus
                autoFocus
                style={styles.valueInput}
                placeholder="Valor"
                placeholderTextColor="#71849A"
              />

              <View style={styles.unitDisplay}>
                <Text style={styles.unitText}>
                  {isLinear
                    ? parameter.dimension === 'phase'
                      ? '°'
                      : '%'
                    : `${
                        PREFIXES.find(
                          (item) => item.value === editPrefix,
                        )?.prefix ?? ''
                      }${SUFFIX[parameter.dimension] ?? ''}`}
                </Text>
              </View>
            </View>

            {!isLinear && (
              <>
                <Text style={styles.prefixTitle}>
                  Prefixo SI
                </Text>

                <ScrollView
                  horizontal
                  showsHorizontalScrollIndicator={false}
                  contentContainerStyle={styles.prefixList}
                  keyboardShouldPersistTaps="handled"
                >
                  {PREFIXES.map((item) => {
                    const active = editPrefix === item.value;

                    return (
                      <Pressable
                        key={item.value}
                        onPress={() => setEditPrefix(item.value)}
                        style={[
                          styles.prefixButton,
                          active && styles.prefixButtonActive,
                        ]}
                      >
                        <Text
                          style={[
                            styles.prefixText,
                            active && styles.prefixTextActive,
                          ]}
                        >
                          {item.prefix || 'Base'}
                        </Text>
                      </Pressable>
                    );
                  })}
                </ScrollView>
              </>
            )}

            <Text style={styles.modalPreview}>
              Valor em SI:{' '}
              {Number.isFinite(previewSI)
                ? previewSI.toExponential(4)
                : '—'}
            </Text>

            <View style={styles.modalActions}>
              <Pressable
                onPress={() => setEditorVisible(false)}
                style={styles.cancelButton}
              >
                <Text style={styles.cancelText}>
                  Cancelar
                </Text>
              </Pressable>

              <Pressable
                onPress={applyManualValue}
                style={styles.applyButton}
              >
                <Text style={styles.applyText}>
                  Aplicar
                </Text>
              </Pressable>
            </View>
          </View>
        </KeyboardAvoidingView>
      </Modal>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    position: 'absolute',
    right: 8,
    bottom: 8,
    width: SIZE,
    height: SIZE + 44,
    alignItems: 'center',
    justifyContent: 'flex-start',
    zIndex: 1000,
    elevation: 15,
    overflow: 'visible',
  },

  dialGesture: {
    position: 'absolute',
    top: 0,
    left: 0,
    width: SIZE,
    height: SIZE,
  },

  rotatingLayer: {
    position: 'absolute',
    top: 0,
    left: 0,
    width: SIZE,
    height: SIZE,
    alignItems: 'center',
    justifyContent: 'center',
  },

  numberButton: {
    position: 'absolute',
    width: 28,
    height: 28,
    borderRadius: 14,
    alignItems: 'center',
    justifyContent: 'center',
    zIndex: 5,
  },

  number: {
    color: '#E2EDF8',
    fontSize: 11,
    fontWeight: '700',
  },

  center: {
    position: 'absolute',
    top: 52,
    left: 52,
    width: 100,
    height: 100,
    borderRadius: 50,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: 'rgba(13,29,47,0.98)',
    borderWidth: 1,
    borderColor: 'rgba(150,190,225,0.75)',
    paddingHorizontal: 7,
    zIndex: 10,
  },

  value: {
    color: '#FFFFFF',
    fontSize: 16,
    fontWeight: 'bold',
    textAlign: 'center',
  },

  name: {
    color: '#AFC5DE',
    fontSize: 10,
    marginTop: 4,
    textAlign: 'center',
  },

  editHint: {
    color: '#70B9FF',
    fontSize: 8,
    fontWeight: '700',
    marginTop: 5,
    letterSpacing: 1,
  },

  stepControls: {
    position: 'absolute',
    top: SIZE + 2,
    left: 0,
    width: SIZE,
    height: 38,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 18,
    zIndex: 20,
  },

  stepButton: {
    width: 34,
    height: 34,
    borderRadius: 17,
    backgroundColor: 'rgba(30,53,76,0.98)',
    borderWidth: 1,
    borderColor: 'rgba(150,190,225,0.85)',
    alignItems: 'center',
    justifyContent: 'center',
  },

  stepText: {
    color: '#FFFFFF',
    fontSize: 24,
    lineHeight: 28,
    fontWeight: '500',
  },

  stepLabel: {
    color: '#AFC5DE',
    fontSize: 9,
    fontWeight: '700',
    letterSpacing: 1,
  },

  modalOverlay: {
    flex: 1,
    backgroundColor: 'rgba(0,0,0,0.72)',
    alignItems: 'center',
    justifyContent: 'center',
    padding: 20,
  },

  modalCard: {
    width: '100%',
    maxWidth: 390,
    backgroundColor: '#132235',
    borderRadius: 18,
    borderWidth: 1,
    borderColor: '#38516D',
    padding: 20,
  },

  modalTitle: {
    color: '#FFFFFF',
    fontSize: 18,
    fontWeight: '700',
  },

  modalSubtitle: {
    color: '#AFC5DE',
    fontSize: 12,
    marginTop: 5,
    marginBottom: 18,
  },

  inputRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
  },

  valueInput: {
    flex: 1,
    height: 52,
    borderRadius: 10,
    borderWidth: 1,
    borderColor: '#49627E',
    backgroundColor: '#0B1726',
    color: '#FFFFFF',
    fontSize: 20,
    paddingHorizontal: 14,
  },

  unitDisplay: {
    minWidth: 68,
    height: 52,
    borderRadius: 10,
    backgroundColor: '#203A55',
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 10,
  },

  unitText: {
    color: '#FFFFFF',
    fontSize: 17,
    fontWeight: '700',
  },

  prefixTitle: {
    color: '#AFC5DE',
    fontSize: 12,
    marginTop: 20,
    marginBottom: 9,
  },

  prefixList: {
    gap: 7,
    paddingVertical: 3,
  },

  prefixButton: {
    minWidth: 42,
    height: 38,
    paddingHorizontal: 10,
    borderRadius: 9,
    backgroundColor: '#203A55',
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: 1,
    borderColor: '#38516D',
  },

  prefixButtonActive: {
    backgroundColor: '#155A91',
    borderColor: '#70B9FF',
  },

  prefixText: {
    color: '#C4D4E5',
    fontSize: 12,
    fontWeight: '600',
  },

  prefixTextActive: {
    color: '#FFFFFF',
  },

  modalPreview: {
    color: '#8FAAC5',
    fontSize: 11,
    marginTop: 17,
  },

  modalActions: {
    flexDirection: 'row',
    justifyContent: 'flex-end',
    gap: 10,
    marginTop: 22,
  },

  cancelButton: {
    paddingHorizontal: 16,
    height: 42,
    borderRadius: 9,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: '#26394D',
  },

  cancelText: {
    color: '#D6E2EF',
    fontWeight: '600',
  },

  applyButton: {
    paddingHorizontal: 20,
    height: 42,
    borderRadius: 9,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: '#0877C9',
  },

  applyText: {
    color: '#FFFFFF',
    fontWeight: '700',
  },
});
