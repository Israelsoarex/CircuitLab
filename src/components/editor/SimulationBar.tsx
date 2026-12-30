
import React from 'react';

import {
  View,
  Text,
  Pressable,
  StyleSheet,
} from 'react-native';

import {
  Save,
  Play,
  Pause,
  RotateCw,
  FlipVertical2,
  Scissors,
  SlidersHorizontal,
  Undo2,
  Redo2,
  Eye,
  Pencil,
  X,
} from 'lucide-react-native';

interface SimulationBarProps {
  isRunning: boolean;

  selected: boolean;
  wireSelected: boolean;
  networkSelected: boolean;

  annotationSelected?: boolean;

  toolsActive: boolean;

  canUndo?: boolean;
  canRedo?: boolean;

  onSave: () => void;
  onRun: () => void;
  onPause: () => void;

  onRotate: () => void;
  onFlip: () => void;
  onDelete: () => void;
  onTools: () => void;

  onObserve: () => void;
  onCutWire: () => void;

  onUndo: () => void;
  onRedo: () => void;

  onRenameAnnotation?: () => void;
  onRotateAnnotation?: () => void;
  onDeselectAnnotation?: () => void;
}

export default function SimulationBar({
  isRunning,
  selected,
  wireSelected,
  networkSelected,
  annotationSelected = false,
  toolsActive,
  canUndo = false,
  canRedo = false,
  onSave,
  onRun,
  onPause,
  onRotate,
  onFlip,
  onDelete,
  onTools,
  onObserve,
  onCutWire,
  onUndo,
  onRedo,
  onRenameAnnotation,
  onRotateAnnotation,
  onDeselectAnnotation,
}: SimulationBarProps) {
  return (
    <View style={styles.container}>
      {annotationSelected ? (
        <>
          <Action
            icon={<Pencil />}
            label="Renomear"
            onPress={onRenameAnnotation ?? (() => {})}
          />

          <Action
            icon={<RotateCw />}
            label="Girar"
            onPress={onRotateAnnotation ?? (() => {})}
          />

          <Action
            icon={<X color="#FF7777" />}
            label="Fechar"
            onPress={onDeselectAnnotation ?? (() => {})}
          />

          <Action
            icon={<Undo2 />}
            label="Desfazer"
            onPress={onUndo}
            disabled={!canUndo}
          />
        </>
      ) : selected ? (
        <>
          <Action
            icon={<RotateCw />}
            label="Rotacionar"
            onPress={onRotate}
          />

          <Action
            icon={<FlipVertical2 />}
            label="Espelhar"
            onPress={onFlip}
          />

          <Action
            icon={
              <SlidersHorizontal
                color={toolsActive ? '#FFD43B' : '#D5DCE5'}
              />
            }
            label="Parâmetros"
            onPress={onTools}
            active={toolsActive}
          />

          <Action
            icon={<Scissors color="#FF7777" />}
            label="Excluir"
            onPress={onDelete}
          />

          <Action
            icon={<Undo2 />}
            label="Desfazer"
            onPress={onUndo}
            disabled={!canUndo}
          />

          <Action
            icon={<Redo2 />}
            label="Refazer"
            onPress={onRedo}
            disabled={!canRedo}
          />
        </>
      ) : wireSelected ? (
        <>
          <Action
            icon={<Eye color="#35D6FF" />}
            label="Osciloscópio"
            onPress={onObserve}
          />

          <Action
            icon={<Scissors color="#FF7777" />}
            label={networkSelected ? 'Apagar rede' : 'Apagar trecho'}
            onPress={onCutWire}
          />

          <Action
            icon={<Undo2 />}
            label="Desfazer"
            onPress={onUndo}
            disabled={!canUndo}
          />

          <Action
            icon={<Redo2 />}
            label="Refazer"
            onPress={onRedo}
            disabled={!canRedo}
          />
        </>
      ) : (
        <>
          <Action
            icon={
              isRunning
                ? <Pause />
                : <Play color="#F4DF00" />
            }
            label={isRunning ? 'Pausar' : 'Simular'}
            onPress={isRunning ? onPause : onRun}
          />

          <Action
            icon={<Save />}
            label="Salvar"
            onPress={onSave}
          />

          <Action
            icon={<Undo2 />}
            label="Desfazer"
            onPress={onUndo}
            disabled={!canUndo}
          />

          <Action
            icon={<Redo2 />}
            label="Refazer"
            onPress={onRedo}
            disabled={!canRedo}
          />
        </>
      )}
    </View>
  );
}

function Action({
  icon,
  label,
  onPress,
  active = false,
  disabled = false,
}: {
  icon: React.ReactNode;
  label: string;
  onPress: () => void;
  active?: boolean;
  disabled?: boolean;
}) {
  return (
    <Pressable
      style={styles.action}
      onPress={onPress}
      disabled={disabled}
      hitSlop={6}
    >
      <View
        style={[
          styles.icon,
          active && styles.activeIcon,
          disabled && styles.disabled,
        ]}
      >
        {icon}
      </View>

      <Text style={[styles.label, disabled && styles.disabled]}>
        {label}
      </Text>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  container: {
    height: 76,
    backgroundColor: '#303030',
    borderTopWidth: 1,
    borderTopColor: '#454545',
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-around',
    paddingHorizontal: 2,
  },

  action: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    gap: 5,
    paddingVertical: 8,
  },

  icon: {
    alignItems: 'center',
    justifyContent: 'center',
  },

  activeIcon: {
    opacity: 1,
  },

  disabled: {
    opacity: 0.3,
  },

  label: {
    fontSize: 9,
    color: '#D5DCE5',
    textAlign: 'center',
  },
});
