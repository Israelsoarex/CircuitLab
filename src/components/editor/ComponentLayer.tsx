
import React, { useState } from 'react';

import {
  StyleSheet,
  View,
} from 'react-native';

import Svg, {
  Rect,
} from 'react-native-svg';

import {
  Gesture,
  GestureDetector,
} from 'react-native-gesture-handler';

import type {
  SharedValue,
} from 'react-native-reanimated';

import type {
  CircuitComponent,
} from '../../types/circuit';

import type {
  ComponentType,
} from './ComponentPalette';

import ACSource from '../../../assets/components/ac_power_source.svg';
import Capacitor from '../../../assets/components/capacitor.svg';
import CurrentSource from '../../../assets/components/dc_current_source.svg';
import DCSource from '../../../assets/components/dc_power_source.svg';
import Diode from '../../../assets/components/diode.svg';
import GND from '../../../assets/components/gnd.svg';
import Inductor from '../../../assets/components/inductor.svg';
import PWMSource from '../../../assets/components/pwm_source.svg';
import Resistor from '../../../assets/components/resistor.svg';

import ACSourceSelected from '../../../assets/components/ac_power_source.selected.svg';
import CapacitorSelected from '../../../assets/components/capacitor.selected.svg';
import CurrentSourceSelected from '../../../assets/components/dc_current_source.selected.svg';
import DCSourceSelected from '../../../assets/components/dc_power_source.selected.svg';
import DiodeSelected from '../../../assets/components/diode.selected.svg';
import GNDSelected from '../../../assets/components/gnd.selected.svg';
import InductorSelected from '../../../assets/components/inductor.selected.svg';
import PWMSourceSelected from '../../../assets/components/pwm_source.selected.svg';
import ResistorSelected from '../../../assets/components/resistor.selected.svg';

import {
  canPlace,
  getFootprint,
  getOrientedFootprint,
  snapToGrid,
  GRID_UNIT,
} from './componentGeometry';

import {
  GRID_WIDTH,
  GRID_HEIGHT,
} from './Grid';

const COMPONENT_ICONS: Record<
  ComponentType,
  React.ComponentType<any>
> = {
  ac_source: ACSource,
  capacitor: Capacitor,
  current_source: CurrentSource,
  dc_source: DCSource,
  diode: Diode,
  gnd: GND,
  inductor: Inductor,
  pwm_source: PWMSource,
  resistor: Resistor,
};

const SELECTED_ICONS: Record<
  ComponentType,
  React.ComponentType<any>
> = {
  ac_source: ACSourceSelected,
  capacitor: CapacitorSelected,
  current_source: CurrentSourceSelected,
  dc_source: DCSourceSelected,
  diode: DiodeSelected,
  gnd: GNDSelected,
  inductor: InductorSelected,
  pwm_source: PWMSourceSelected,
  resistor: ResistorSelected,
};

interface Preview {
  id: string;
  x: number;
  y: number;
  valid: boolean;
}

interface ComponentLayerProps {
  components: CircuitComponent[];
  selectedId: string | null;

  scale: SharedValue<number>;

  parentPanGesture: any;
  parentTapGesture: any;

  onSelect: (id: string) => void;

  onMove: (
    id: string,
    x: number,
    y: number,
  ) => void;

  onPreviewMove: (
    id: string,
    x: number,
    y: number,
  ) => void;
}

export default function ComponentLayer({
  components,
  selectedId,
  scale,
  parentPanGesture,
  parentTapGesture,
  onSelect,
  onMove,
  onPreviewMove,
}: ComponentLayerProps) {
  const [preview, setPreview] =
    useState<Preview | null>(null);

  return (
    <View
      style={StyleSheet.absoluteFill}
      pointerEvents="box-none"
    >
      {components.map((component) => {
        const footprint = getFootprint(
          component.type,
        );

        const oriented = getOrientedFootprint(
          component,
        );

        const width =
          footprint.columns * GRID_UNIT;

        const height =
          footprint.rows * GRID_UNIT;

        const visualWidth =
          oriented.columns * GRID_UNIT;

        const visualHeight =
          oriented.rows * GRID_UNIT;

        const isSelected =
          component.id === selectedId;

        const isDragging =
          preview?.id === component.id;

        const displayedX =
          isDragging
            ? preview.x
            : component.x;

        const displayedY =
          isDragging
            ? preview.y
            : component.y;

        const Icon = isSelected
          ? SELECTED_ICONS[component.type]
          : COMPONENT_ICONS[component.type];

        const renderLeft =
          displayedX +
          (visualWidth - width) / 2;

        const renderTop =
          displayedY +
          (visualHeight - height) / 2;

        const tap = Gesture.Tap()
          .runOnJS(true)
          .maxDuration(250)
          .maxDistance(5)
          .onEnd((_event, success) => {
            if (success) {
              onSelect(component.id);
            }
          });

        const pan = Gesture.Pan()
          .runOnJS(true)
          .maxPointers(1)
          .minDistance(8)
          .blocksExternalGesture(parentPanGesture)
          .blocksExternalGesture(parentTapGesture)
          .onBegin(() => {
            onSelect(component.id);

            setPreview({
              id: component.id,
              x: component.x,
              y: component.y,
              valid: true,
            });

            onPreviewMove(
              component.id,
              component.x,
              component.y,
            );
          })
          .onUpdate((event) => {
            const zoom = scale.value || 1;

            const candidateX = snapToGrid(
              component.x +
              event.translationX / zoom,
            );

            const candidateY = snapToGrid(
              component.y +
              event.translationY / zoom,
            );

            const candidate: CircuitComponent = {
              ...component,
              x: candidateX,
              y: candidateY,
            };

            const valid = canPlace(
              candidate,
              components,
            );

            const visualX = Math.max(
              0,
              Math.min(
                GRID_WIDTH - width,
                candidateX,
              ),
            );

            const visualY = Math.max(
              0,
              Math.min(
                GRID_HEIGHT - height,
                candidateY,
              ),
            );

            setPreview({
              id: component.id,
              x: visualX,
              y: visualY,
              valid,
            });

            // Atualiza os terminais durante o movimento.
            onPreviewMove(
              component.id,
              visualX,
              visualY,
            );
          })
          .onEnd((event) => {
            const zoom = scale.value || 1;

            const finalX = snapToGrid(
              component.x +
              event.translationX / zoom,
            );

            const finalY = snapToGrid(
              component.y +
              event.translationY / zoom,
            );

            const candidate: CircuitComponent = {
              ...component,
              x: finalX,
              y: finalY,
            };

            if (
              canPlace(candidate, components)
            ) {
              onMove(
                component.id,
                finalX,
                finalY,
              );

              onPreviewMove(
                component.id,
                finalX,
                finalY,
              );
            } else {
              onPreviewMove(
                component.id,
                component.x,
                component.y,
              );
            }

            setPreview(null);
          })
          .onFinalize((_event, success) => {
            if (!success) {
              onPreviewMove(
                component.id,
                component.x,
                component.y,
              );
            }

            setPreview(null);
          });

        return (
          <GestureDetector
            key={component.id}
            gesture={Gesture.Race(pan, tap)}
          >
            <View
              style={[
                styles.component,
                {
                  left: renderLeft,
                  top: renderTop,
                  width,
                  height,

                  transform: [
                    {
                      rotate: `${
                        component.rotation ?? 0
                      }deg`,
                    },
                    {
                      scaleX:
                        component.flipX ? -1 : 1,
                    },
                    {
                      scaleY:
                        component.flipY ? -1 : 1,
                    },
                  ],
                },
              ]}
            >
              {isDragging && !preview.valid && (
                <Svg
                  pointerEvents="none"
                  width={visualWidth}
                  height={visualHeight}
                  style={StyleSheet.absoluteFill}
                >
                  <Rect
                    x={1}
                    y={1}
                    width={visualWidth - 2}
                    height={visualHeight - 2}
                    fill="rgba(255, 45, 45, 0.20)"
                    stroke="#FF3030"
                    strokeWidth={2}
                  />
                </Svg>
              )}

              <Icon
                width={width}
                height={height}
              />
            </View>
          </GestureDetector>
        );
      })}
    </View>
  );
}

const styles = StyleSheet.create({
  component: {
    position: 'absolute',
    alignItems: 'center',
    justifyContent: 'center',
  },
});
