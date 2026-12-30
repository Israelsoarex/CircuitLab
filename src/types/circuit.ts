
import type { ComponentType } from '../components/editor/ComponentPalette';

export type ElectricalDimension =
  | 'resistance'
  | 'capacitance'
  | 'inductance'
  | 'voltage'
  | 'current'
  | 'frequency'
  | 'phase'
  | 'time'
  | 'duty_cycle';

export interface ElectricalParameter {
  key: string;
  name: string;
  dimension: ElectricalDimension;

  // Valor sempre armazenado na unidade-base do SI.
  // Exemplos: 1000 ohms, 0.000001 farads, 60 hertz.
  siValue: number;

  // Unidade usada para apresentar o valor ao usuário.
  displayUnit: string;
}

export interface CircuitComponent {
  id: string;
  type: ComponentType;

  x: number;
  y: number;

  rotation: 0 | 90 | 180 | 270;
  flipX?: boolean;
  flipY?: boolean;

  // Identificador: R1, C1, V1...
  label: string;

  // Campo legado de apresentação.
  // Os valores elétricos reais ficam em parameters.
  value: string;

  parameters?: ElectricalParameter[];

  // Modelo específico, especialmente útil para diodos.
  model?: string;

  showLabel?: boolean;
  showValue?: boolean;

  locked?: boolean;
  // Deslocamentos independentes das anotações em relação
  // ao centro do componente, no sistema de coordenadas local.

  labelOffset?: Point;
  valueOffset?: Point;

  // Rotação visual independente das posições.
  labelRotation?: 0 | 90 | 180 | 270;
  valueRotation?: 0 | 90 | 180 | 270;
}

export interface Point {
  x: number;
  y: number;
}
