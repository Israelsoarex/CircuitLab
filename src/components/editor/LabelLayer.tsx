
import React, { useRef, useState } from 'react';

import {
  View,
  Text,
  StyleSheet,
} from 'react-native';

import {
  Gesture,
  GestureDetector,
} from 'react-native-gesture-handler';

import type { SharedValue } from 'react-native-reanimated';

import type {
  CircuitComponent,
  Point,
} from '../../types/circuit';

import {
  getOrientedFootprint,
  getDefaultAnnotationOffset,
  GRID_UNIT,
} from './componentGeometry';

export type LabelKind = 'label' | 'value';

export interface SelectedAnnotation {
  componentId: string;
  kind: LabelKind;
}

interface LabelLayerProps {
  components: CircuitComponent[];
  scale: SharedValue<number>;
  parentPanGesture: any;
  parentTapGesture: any;

  selectedAnnotation: SelectedAnnotation | null;

  onUpdateOffset: (
    componentId: string,
    kind: LabelKind,
    offset: Point,
  ) => void;

  onLabelSelect: (
    componentId: string,
    kind: LabelKind,
  ) => void;
}



function getAnnotationRotation(
  component: CircuitComponent,
  kind: LabelKind,
): number {
  return kind === 'label'
    ? component.labelRotation ?? 0
    : component.valueRotation ?? 0;
}


function transformOffset(
  offset: Point,
  component: CircuitComponent,
): Point {
  // O deslocamento acompanha a rotação do componente,
  // mas não é invertido pelo espelhamento.
  const angle = (component.rotation * Math.PI) / 180;

  return {
    x: offset.x * Math.cos(angle) -
      offset.y * Math.sin(angle),

    y: offset.x * Math.sin(angle) +
      offset.y * Math.cos(angle),
  };
}


function inverseTransformOffset(
  offset: Point,
  component: CircuitComponent,
): Point {
  const angle = (-component.rotation * Math.PI) / 180;

  return {
    x: offset.x * Math.cos(angle) -
      offset.y * Math.sin(angle),

    y: offset.x * Math.sin(angle) +
      offset.y * Math.cos(angle),
  };
}


export default function LabelLayer({
  components,
  scale,
  parentPanGesture,
  parentTapGesture,
  selectedAnnotation,
  onUpdateOffset,
  onLabelSelect,
}: LabelLayerProps) {
  const initialOffsets = useRef<Record<string, Point>>({});

  const [previewOffsets, setPreviewOffsets] =
    useState<Record<string, Point>>({});

  return (
    <View
      pointerEvents="box-none"
      style={StyleSheet.absoluteFill}
    >
      {components.map((component) => {
        const footprint = getOrientedFootprint(component);

        const centerX =
          component.x + (footprint.columns * GRID_UNIT) / 2;

        const centerY =
          component.y + (footprint.rows * GRID_UNIT) / 2;

        const annotations: {
          kind: LabelKind;
          text: string;
          offset: Point;
        }[] = [];

        if (component.showLabel !== false && component.label) {
          annotations.push({
            kind: 'label',
            text: component.label,
            offset:
              component.labelOffset ??
              getDefaultAnnotationOffset(component.type, 'label')
          });
        }

        if (component.showValue !== false && component.value) {
          annotations.push({
            kind: 'value',
            text: component.value,
            offset:
              component.valueOffset ??
              getDefaultAnnotationOffset(component.type, 'value')
          });
        }

        return annotations.map((annotation) => {
          const key = `${component.id}:${annotation.kind}`;

          const currentOffset =
            previewOffsets[key] ?? annotation.offset;

          const transformed = transformOffset(
            currentOffset,
            component,
          );

          const x = centerX + transformed.x;
          const y = centerY + transformed.y;

          const selected =
            selectedAnnotation?.componentId === component.id &&
            selectedAnnotation?.kind === annotation.kind;

          const textRotation = getAnnotationRotation(
            component,
            annotation.kind,
          );

          const pan = Gesture.Pan()
            .runOnJS(true)
            .maxPointers(1)
            .minDistance(3)
            .blocksExternalGesture(parentPanGesture)
            .blocksExternalGesture(parentTapGesture)
            .onBegin(() => {
              initialOffsets.current[key] = annotation.offset;

              onLabelSelect(
                component.id,
                annotation.kind,
              );
            })
            .onUpdate((event) => {
              const zoom = scale.value || 1;

              const globalDelta = {
                x: event.translationX / zoom,
                y: event.translationY / zoom,
              };

              const localDelta = inverseTransformOffset(
                globalDelta,
                component,
              );

              const initial =
                initialOffsets.current[key] ??
                annotation.offset;

              setPreviewOffsets((current) => ({
                ...current,
                [key]: {
                  x: initial.x + localDelta.x,
                  y: initial.y + localDelta.y,
                },
              }));
            })
            .onEnd((event) => {
              const zoom = scale.value || 1;

              const globalDelta = {
                x: event.translationX / zoom,
                y: event.translationY / zoom,
              };

              const localDelta = inverseTransformOffset(
                globalDelta,
                component,
              );

              const initial =
                initialOffsets.current[key] ??
                annotation.offset;

              onUpdateOffset(
                component.id,
                annotation.kind,
                {
                  x: initial.x + localDelta.x,
                  y: initial.y + localDelta.y,
                },
              );
            })
            .onFinalize(() => {
              delete initialOffsets.current[key];

              setPreviewOffsets((current) => {
                const next = { ...current };
                delete next[key];
                return next;
              });
            });

          const tap = Gesture.Tap()
            .runOnJS(true)
            .maxDuration(250)
            .maxDistance(5)
            .onEnd((_event, success) => {
              if (!success) return;

              onLabelSelect(
                component.id,
                annotation.kind,
              );
            });

          return (
            <GestureDetector
              key={key}
              gesture={Gesture.Race(pan, tap)}
            >
              <View
                collapsable={false}
                style={[
                  styles.labelHitArea,
                  {
                    left: x,
                    top: y,
                  },
                  selected && styles.selected,
                ]}
              >
                <Text
                  numberOfLines={1}
                  style={[
                    styles.text,
                    annotation.kind === 'label'
                      ? styles.identifier
                      : styles.value,
                    {
                      transform: [
                        { rotate: `${textRotation}deg` },
                      ],
                    },
                    selected && styles.selectedText,
                  ]}
                >
                  {annotation.text}
                </Text>
              </View>
            </GestureDetector>
          );
        });
      })}
    </View>
  );
}

const styles = StyleSheet.create({
  labelHitArea: {
    position: 'absolute',
    alignSelf: 'flex-start',
    transform: [{ translateX: -50 }, { translateY: -10 }],
    paddingHorizontal: 3,
    paddingVertical: 2,
    borderRadius: 4,
    backgroundColor: 'transparent',
  },

  selected: {
    backgroundColor: 'rgba(42, 132, 190, 0.30)',
    borderWidth: 1,
    borderColor: '#35B8FF',
  },

  text: {
    textAlign: 'center',
    includeFontPadding: false,
  },

  identifier: {
    color: '#E8F3FF',
    fontSize: 12,
    fontWeight: '700',
  },

  value: {
    color: '#AFC3D8',
    fontSize: 11,
    fontWeight: '500',
  },

  selectedText: {
    color: '#FFFFFF',
  },
});
