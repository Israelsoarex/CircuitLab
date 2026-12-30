
import React, { useRef, useState } from 'react';

import {
  View,
  Text,
  TextInput,
  Pressable,
  StyleSheet,
  StatusBar,
  Alert,
} from 'react-native';

import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { createDefaultComponent } from '../components/editor/componentDefaults';

import CircularValueSelector, {
  formatParameter,
} from '../components/editor/CircularValueSelector';

import Viewport from '../components/editor/Viewport';

import ComponentPalette, {
  type ComponentType,
} from '../components/editor/ComponentPalette';

import SimulationBar from '../components/editor/SimulationBar';

import {
  findFreePosition,
  getFootprint,
  GRID_UNIT,
  canPlace,
} from '../components/editor/componentGeometry';

import type {
  CircuitComponent,
  Point,
} from '../types/circuit';

import type { WireSegment } from '../types/wire';

import { getWireSegments } from '../types/wire';

import { useCircuitStore } from '../stores/circuitStore';

import type { SelectedAnnotation } from '../components/editor/LabelLayer';

interface EditorScreenProps {
  onBack: () => void;
}

const COMPONENT_PREFIX: Record<ComponentType, string> = {
  ac_source: 'V',
  capacitor: 'C',
  current_source: 'I',
  diode: 'D',
  dc_source: 'V',
  gnd: 'GND',
  inductor: 'L',
  pwm_source: 'VP',
  resistor: 'R',
};

export default function EditorScreen({
  onBack,
}: EditorScreenProps) {
  const insets = useSafeAreaInsets();

  const [components, setComponents] =
    useState<CircuitComponent[]>([]);

  const [selectedId, setSelectedId] =
    useState<string | null>(null);

  const [isRunning, setIsRunning] =
    useState(false);

  const [isValueSelectorOpen, setIsValueSelectorOpen] =
    useState(false);

  const [selectedSegmentIds, setSelectedSegmentIds] =
    useState<string[]>([]);

  const [networkSelected, setNetworkSelected] =
    useState(false);

  const [selectedAnnotation, setSelectedAnnotation] =
    useState<SelectedAnnotation | null>(null);

  const visibleCenter = useRef({
    x: 480,
    y: 320,
  });

  // =====================================================
  // COMPONENTES
  // =====================================================

  const addComponent = (type: ComponentType) => {
    setComponents((current) => {
      const prefix = COMPONENT_PREFIX[type];

      const count =
        current.filter((item) =>
          item.label.startsWith(prefix),
        ).length + 1;

      const footprint = getFootprint(type);

      const desiredX =
        visibleCenter.current.x -
        (footprint.columns * GRID_UNIT) / 2;

      const desiredY =
        visibleCenter.current.y -
        (footprint.rows * GRID_UNIT) / 2;

      const position = findFreePosition(
        type,
        desiredX,
        desiredY,
        current,
      );

      if (!position) {
        Alert.alert(
          'Sem espaço disponível',
          'Não foi encontrada uma posição livre para este componente.',
        );

        return current;
      }

      const newComponent = createDefaultComponent(
        `${type}-${Date.now()}-${current.length}`,
        type,
        position.x,
        position.y,
        `${prefix}${count}`,
      );

      setSelectedId(newComponent.id);
      setSelectedAnnotation(null);
      setSelectedSegmentIds([]);
      setNetworkSelected(false);
      setIsValueSelectorOpen(false);

      return [...current, newComponent];
    });
  };

  const moveComponent = (
    id: string,
    x: number,
    y: number,
  ) => {
    setComponents((current) =>
      current.map((component) =>
        component.id === id
          ? { ...component, x, y }
          : component,
      ),
    );
  };

  // =====================================================
  // ANOTAÇÕES: IDENTIFICAÇÃO E VALOR
  // =====================================================

  const updateLabelOffset = (
    componentId: string,
    kind: 'label' | 'value',
    offset: Point,
  ) => {
    setComponents((current) =>
      current.map((component) => {
        if (component.id !== componentId) {
          return component;
        }

        return kind === 'label'
          ? { ...component, labelOffset: offset }
          : { ...component, valueOffset: offset };
      }),
    );
  };

  const handleLabelSelect = (
    componentId: string,
    kind: 'label' | 'value',
  ) => {
    setSelectedAnnotation({
      componentId,
      kind,
    });

    setSelectedId(null);
    setSelectedSegmentIds([]);
    setNetworkSelected(false);
    setIsValueSelectorOpen(false);
  };

  const selectedAnnotationComponent = components.find(
    (component) =>
      component.id === selectedAnnotation?.componentId,
  );

  const selectedAnnotationText =
    selectedAnnotation?.kind === 'label'
      ? selectedAnnotationComponent?.label ?? ''
      : selectedAnnotationComponent?.value ?? '';

  const renameSelectedAnnotation = (text: string) => {
    if (!selectedAnnotation) return;

    setComponents((current) =>
      current.map((component) => {
        if (component.id !== selectedAnnotation.componentId) {
          return component;
        }

        if (selectedAnnotation.kind === 'label') {
          return {
            ...component,
            label: text,
          };
        }

        return {
          ...component,
          value: text,
        };
      }),
    );
  };


const rotateSelectedAnnotation = () => {
  if (!selectedAnnotation) return;

  const { componentId, kind } = selectedAnnotation;

  setComponents((current) =>
    current.map((component) => {
      if (component.id !== componentId) {
        return component;
      }

      if (kind === 'label') {
        const currentRotation =
          component.labelRotation ?? 0;

        const nextRotation =
          ((currentRotation + 90) % 360) as
            0 | 90 | 180 | 270;

        return {
          ...component,
          labelRotation: nextRotation,
        };
      }

      const currentRotation =
        component.valueRotation ?? 0;

      const nextRotation =
        ((currentRotation + 90) % 360) as
          0 | 90 | 180 | 270;

      return {
        ...component,
        valueRotation: nextRotation,
      };
    }),
  );
};


  // =====================================================
  // ROTAÇÃO E ESPELHAMENTO DE COMPONENTES
  // =====================================================

  const rotateSelected = () => {
    if (!selectedId) return;

    setComponents((current) => {
      const selected = current.find(
        (component) => component.id === selectedId,
      );

      if (!selected) return current;

      const nextRotation = (
        ((selected.rotation ?? 0) + 90) % 360
      ) as 0 | 90 | 180 | 270;

      const candidate: CircuitComponent = {
        ...selected,
        rotation: nextRotation,
      };

      if (!canPlace(candidate, current)) {
        Alert.alert(
          'Não é possível rotacionar',
          'O componente ficaria fora da grade ou sobre outro componente.',
        );

        return current;
      }

      return current.map((component) =>
        component.id === selectedId
          ? candidate
          : component,
      );
    });
  };

  const toggleFlipY = () => {
    if (!selectedId) return;

    setComponents((current) =>
      current.map((component) =>
        component.id === selectedId
          ? {
              ...component,
              flipY: !component.flipY,
            }
          : component,
      ),
    );
  };

  const deleteSelected = () => {
    if (!selectedId) return;

    setComponents((current) =>
      current.filter(
        (component) => component.id !== selectedId,
      ),
    );

    setSelectedId(null);
    setSelectedAnnotation(null);
    setIsValueSelectorOpen(false);
  };

  // =====================================================
  // PARÂMETROS ELÉTRICOS
  // =====================================================

  const selectedComponent = components.find(
    (component) => component.id === selectedId,
  );

  const selectedParameter =
    selectedComponent?.parameters?.[0];

  const updateParameter = (
    updatedParameter: NonNullable<
      CircuitComponent['parameters']
    >[number],
  ) => {
    if (!selectedId) return;

    setComponents((current) =>
      current.map((component) => {
        if (component.id !== selectedId) {
          return component;
        }

        const parameters = (
          component.parameters ?? []
        ).map((parameter) =>
          parameter.key === updatedParameter.key
            ? updatedParameter
            : parameter,
        );

        return {
          ...component,
          parameters,
          value:
            parameters.length > 0
              ? parameters.map(formatParameter).join(' · ')
              : component.value,
        };
      }),
    );
  };

  const toggleValueSelector = () => {
    if (!selectedParameter) {
      Alert.alert(
        'Nenhum componente selecionado',
        'Selecione um componente que possua um parâmetro ajustável.',
      );

      return;
    }

    setIsValueSelectorOpen((current) => !current);
  };

  // =====================================================
  // SELEÇÃO DE FIOS
  // =====================================================

  const handleWireSelectionChange = (
    segmentIds: string[],
    network: boolean,
  ) => {
    setSelectedSegmentIds(segmentIds);
    setNetworkSelected(network);

    if (segmentIds.length > 0) {
      setSelectedId(null);
      setSelectedAnnotation(null);
      setIsValueSelectorOpen(false);
    }
  };

  const handleWireSegmentPress = (
    _segment: WireSegment,
  ) => {
    setSelectedId(null);
    setSelectedAnnotation(null);
    setIsValueSelectorOpen(false);
  };

  // =====================================================
  // OBSERVAÇÃO DE FIO
  // =====================================================

  const observeWire = () => {
    if (selectedSegmentIds.length === 0) return;

    Alert.alert(
      'Osciloscópio',
      'A interface de osciloscópio será conectada ao resultado de tensão do ngspice.',
    );
  };

  // =====================================================
  // CORTAR SEGMENTO
  // =====================================================

  const cutSelectedSegment = () => {
    if (selectedSegmentIds.length === 0) return;

    const store = useCircuitStore.getState();

    const segments = getWireSegments(store.wires);

    const selectedSegment = segments.find(
      (segment) => segment.id === selectedSegmentIds[0],
    );

    if (!selectedSegment) {
      setSelectedSegmentIds([]);
      setNetworkSelected(false);
      return;
    }

    const originalWire = store.wires.find(
      (wire) => wire.id === selectedSegment.wireId,
    );

    if (!originalWire) return;

    const index = selectedSegment.index;
    const points = originalWire.points;

    const before = points.slice(0, index + 1);
    const after = points.slice(index + 1);

    store.removeWire(originalWire.id);

    if (before.length >= 2) {
      store.addWire({
        points: before,
      });
    }

    if (after.length >= 2) {
      store.addWire({
        points: after,
      });
    }

    setSelectedSegmentIds([]);
    setNetworkSelected(false);
  };

  // =====================================================
  // CORTAR REDE INTEIRA
  // =====================================================

  const cutSelectedNetwork = () => {
    if (selectedSegmentIds.length === 0) return;

    const store = useCircuitStore.getState();

    const segments = getWireSegments(store.wires);

    const selectedIds = new Set(selectedSegmentIds);

    const selectedWireIds = new Set(
      segments
        .filter((segment) => selectedIds.has(segment.id))
        .map((segment) => segment.wireId),
    );

    for (const wireId of selectedWireIds) {
      store.removeWire(wireId);
    }

    setSelectedSegmentIds([]);
    setNetworkSelected(false);
  };

  const cutWire = () => {
    if (networkSelected) {
      cutSelectedNetwork();
    } else {
      cutSelectedSegment();
    }
  };

  // =====================================================
  // RENDERIZAÇÃO
  // =====================================================

  return (
    <View style={styles.container}>
      <StatusBar barStyle="light-content" />

      {/* CABEÇALHO */}
      <View
        style={[
          styles.header,
          { paddingTop: insets.top + 8 },
        ]}
      >
        <Pressable onPress={onBack}>
          <Text style={styles.back}>← Voltar</Text>
        </Pressable>

        <Text style={styles.logo}>CircuitLab</Text>

        <View style={{ width: 45 }} />
      </View>

      {/* PALETA DE COMPONENTES */}
      <ComponentPalette
        selected={null}
        onSelect={addComponent}
      />

      {/* ÁREA DE EDIÇÃO */}
      <View style={styles.viewport}>
        <Viewport
          components={components}
          selectedId={selectedId}
          selectedAnnotation={selectedAnnotation}

          onSelect={(id) => {
            setSelectedId(id);
            setSelectedAnnotation(null);
            setSelectedSegmentIds([]);
            setNetworkSelected(false);
            setIsValueSelectorOpen(false);
          }}

          onMove={moveComponent}

          onBackgroundPress={() => {
            setSelectedId(null);
            setSelectedAnnotation(null);
            setSelectedSegmentIds([]);
            setNetworkSelected(false);
            setIsValueSelectorOpen(false);
          }}

          onVisibleCenterChange={(x, y) => {
            visibleCenter.current = { x, y };
          }}

          onWireSelectionChange={handleWireSelectionChange}

          onWireSegmentPress={handleWireSegmentPress}

          onUpdateLabelOffset={updateLabelOffset}

          onLabelSelect={handleLabelSelect}
        />

        {/* SELETOR DE VALORES */}
        {isValueSelectorOpen && selectedParameter && (
          <CircularValueSelector
            key={`${selectedComponent?.id}-${selectedParameter.key}`}
            parameter={selectedParameter}
            onChange={updateParameter}
          />
        )}
      </View>

      {/* BARRA INFERIOR */}
      <View
        style={{
          paddingBottom: insets.bottom,
        }}
      >
        {selectedAnnotation && selectedAnnotationComponent ? (
          // BARRA DE CONTEXTO DA ANOTAÇÃO
          <View style={styles.annotationBar}>
            <View style={styles.annotationHeader}>
              <Text style={styles.annotationTitle}>
                {selectedAnnotation.kind === 'label'
                  ? 'Identificação'
                  : 'Valor'}
              </Text>

              <Pressable
                onPress={() => setSelectedAnnotation(null)}
                style={styles.closeButton}
              >
                <Text style={styles.closeText}>✕</Text>
              </Pressable>
            </View>

            <View style={styles.annotationActions}>
              <TextInput
                value={selectedAnnotationText}
                onChangeText={renameSelectedAnnotation}
                placeholder={
                  selectedAnnotation.kind === 'label'
                    ? 'Nome do componente'
                    : 'Valor'
                }
                placeholderTextColor="#8493A5"
                selectTextOnFocus
                style={styles.annotationInput}
              />

              <Pressable
                onPress={rotateSelectedAnnotation}
                style={styles.annotationButton}
              >
                <Text style={styles.annotationButtonText}>
                  ↻ Girar
                </Text>
              </Pressable>

              <Pressable
                onPress={() => setSelectedAnnotation(null)}
                style={styles.annotationButton}
              >
                <Text style={styles.annotationButtonText}>
                  Concluir
                </Text>
              </Pressable>
            </View>
          </View>
        ) : (
          // BARRA NORMAL DO EDITOR
          <SimulationBar
            isRunning={isRunning}
            selected={!!selectedComponent}
            wireSelected={selectedSegmentIds.length > 0}
            networkSelected={networkSelected}
            toolsActive={isValueSelectorOpen}
            canUndo={false}
            canRedo={false}

            onSave={() =>
              Alert.alert(
                'Salvar',
                'O sistema de projetos será integrado nesta ação.',
              )
            }

            onRun={() => {
              setIsRunning(true);

              Alert.alert(
                'Simulação',
                'O motor de simulação será integrado nesta ação.',
              );
            }}

            onPause={() => setIsRunning(false)}
            onRotate={rotateSelected}
            onFlip={toggleFlipY}
            onDelete={deleteSelected}
            onTools={toggleValueSelector}
            onObserve={observeWire}
            onCutWire={cutWire}
            onUndo={() => {}}
            onRedo={() => {}}
          />
        )}
      </View>
    </View>
  );
}

// =======================================================
// ESTILOS
// =======================================================

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: '#080F19',
  },

  header: {
    paddingHorizontal: 20,
    paddingBottom: 12,
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    backgroundColor: '#303030',
  },

  back: {
    color: '#70B9FF',
    fontSize: 14,
  },

  logo: {
    color: '#FFFFFF',
    fontSize: 17,
    fontWeight: 'bold',
  },

  viewport: {
    flex: 1,
    overflow: 'hidden',
    position: 'relative',
  },

  // BARRA DE CONTEXTO DAS ANOTAÇÕES

  annotationBar: {
    backgroundColor: '#172536',
    borderTopWidth: 1,
    borderTopColor: '#30465E',
    paddingHorizontal: 14,
    paddingTop: 10,
    paddingBottom: 12,
  },

  annotationHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: 10,
  },

  annotationTitle: {
    color: '#FFFFFF',
    fontSize: 14,
    fontWeight: '700',
  },

  closeButton: {
    width: 30,
    height: 30,
    borderRadius: 8,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: '#26394D',
  },

  closeText: {
    color: '#D8E5F2',
    fontSize: 16,
    fontWeight: '600',
  },

  annotationActions: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },

  annotationInput: {
    flex: 1,
    minWidth: 0,
    height: 42,
    borderRadius: 8,
    paddingHorizontal: 10,
    color: '#FFFFFF',
    backgroundColor: '#0D1927',
    borderWidth: 1,
    borderColor: '#38516B',
    fontSize: 14,
  },

  annotationButton: {
    height: 42,
    paddingHorizontal: 11,
    borderRadius: 8,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: '#263D55',
  },

  annotationButtonText: {
    color: '#FFFFFF',
    fontSize: 12,
    fontWeight: '600',
  },
});
