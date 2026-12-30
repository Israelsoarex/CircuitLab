
import React from 'react';
import {
  View,
  StyleSheet,
} from 'react-native';

import {
  Gesture,
  GestureDetector,
} from 'react-native-gesture-handler';

import type { CircuitComponent } from '../../types/circuit';

import {
  getComponentTerminals,
  type ComponentTerminal,
} from '../../core/circuit/terminalGeometry';

interface TerminalLayerProps {
  components: CircuitComponent[];
  activeTerminalKey: string | null;
  parentPanGesture: any;
  parentTapGesture: any;
  onTerminalPress: (terminal: ComponentTerminal) => void;
}

export default function TerminalLayer({
  components,
  activeTerminalKey,
  parentPanGesture,
  parentTapGesture,
  onTerminalPress,
}: TerminalLayerProps) {
  return (
    <View
      style={StyleSheet.absoluteFill}
      pointerEvents="box-none"
    >
      {components.flatMap((component) =>
        getComponentTerminals(component).map((terminal) => {
          const key =
            `${terminal.componentId}:${terminal.terminalId}`;

          const isActive = activeTerminalKey === key;

          const tap = Gesture.Tap()
            .runOnJS(true)
            .maxDuration(300)
            .maxDistance(8)
            .blocksExternalGesture(parentPanGesture)
            .blocksExternalGesture(parentTapGesture)
            .onEnd((_event, success) => {
              if (success) {
                onTerminalPress(terminal);
              }
            });

          return (
            <GestureDetector
              key={key}
              gesture={tap}
            >
              <View
                style={[
                  styles.hitArea,
                  {
                    left: terminal.x - 10,
                    top: terminal.y - 10,
                  },
                ]}
              >
                <View
                  style={[
                    styles.terminal,
                    isActive && styles.activeTerminal,
                  ]}
                />
              </View>
            </GestureDetector>
          );
        }),
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  hitArea: {
    position: 'absolute',
    width: 20,
    height: 20,
    alignItems: 'center',
    justifyContent: 'center',
  },

  terminal: {
    width: 6,
    height: 6,
    borderRadius: 3,
    backgroundColor: '#8DA9C4',
    borderWidth: 1,
    borderColor: '#D7E8F5',
  },

  activeTerminal: {
    width: 9,
    height: 9,
    borderRadius: 5,
    backgroundColor: '#35D6FF',
    borderColor: '#FFFFFF',
    borderWidth: 1,
  },
});
