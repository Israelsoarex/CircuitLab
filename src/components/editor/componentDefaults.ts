
import type {
  CircuitComponent,
  ElectricalParameter,
} from '../../types/circuit';
import {
  COMPONENT_ANNOTATION_OFFSETS,
} from './componentGeometry';

import type { ComponentType } from './ComponentPalette';

function parameter(
  key: string,
  name: string,
  dimension: ElectricalParameter['dimension'],
  siValue: number,
  displayUnit: string,
): ElectricalParameter {
  return {
    key,
    name,
    dimension,
    siValue,
    displayUnit,
  };
}

export function createDefaultParameters(
  type: ComponentType,
): ElectricalParameter[] {
  switch (type) {
    case 'resistor':
      return [
        parameter('resistance', 'Resistência', 'resistance', 1000, 'kΩ'),
      ];

    case 'capacitor':
      return [
        parameter('capacitance', 'Capacitância', 'capacitance', 1e-6, 'µF'),
      ];

    case 'inductor':
      return [
        parameter('inductance', 'Indutância', 'inductance', 1e-3, 'mH'),
      ];

    case 'dc_source':
      return [
        parameter('voltage', 'Tensão', 'voltage', 5, 'V'),
      ];

    case 'ac_source':
      return [
        parameter('amplitude', 'Amplitude', 'voltage', 5, 'V'),
        parameter('frequency', 'Frequência', 'frequency', 60, 'Hz'),
        parameter('phase', 'Fase', 'phase', 0, '°'),
        parameter('offset', 'Offset DC', 'voltage', 0, 'V'),
      ];

    case 'current_source':
      return [
        parameter('current', 'Corrente', 'current', 0.01, 'mA'),
      ];

    case 'pwm_source':
      return [
        parameter('amplitude', 'Amplitude', 'voltage', 5, 'V'),
        parameter('frequency', 'Frequência', 'frequency', 1000, 'kHz'),
        parameter('dutyCycle', 'Ciclo ativo', 'duty_cycle', 0.5, '%'),
        parameter('phase', 'Fase', 'phase', 0, '°'),
      ];

    case 'diode':
      return [
        parameter('forwardVoltage', 'Queda direta', 'voltage', 0.7, 'V'),
      ];

    case 'gnd':
      return [];

    default:
      return [];
  }
}

function defaultDisplayValue(type: ComponentType): string {
  switch (type) {
    case 'resistor':
      return '1 kΩ';
    case 'capacitor':
      return '1 µF';
    case 'inductor':
      return '1 mH';
    case 'dc_source':
      return '5 V';
    case 'ac_source':
      return '5 V · 60 Hz';
    case 'current_source':
      return '10 mA';
    case 'pwm_source':
      return '5 V · 1 kHz';
    case 'diode':
      return '0.7 V';
    case 'gnd':
      return '';
    default:
      return '';
  }
}


export function createDefaultComponent(
  id: string,
  type: ComponentType,
  x: number,
  y: number,
  label: string,
): CircuitComponent {
  const annotationOffsets =
    COMPONENT_ANNOTATION_OFFSETS[type];

  const isGround = type === 'gnd';

  return {
    id,
    type,
    x,
    y,

    rotation: 0,
    flipX: false,
    flipY: false,

    label,
    value: defaultDisplayValue(type),

    parameters: createDefaultParameters(type),

    model: type === 'diode' ? '1N4148' : undefined,

    showLabel: !isGround,
    showValue: !isGround,

    labelOffset: annotationOffsets.label,
    valueOffset: annotationOffsets.value,

    labelRotation: 0,
    valueRotation: 0,

    locked: false,
  };
}
