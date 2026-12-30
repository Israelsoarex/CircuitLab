import type { CircuitComponent, Point } from '../../types/circuit';
import type { ComponentType } from '../../components/editor/ComponentPalette';

/**
 * Geometria elétrica dos terminais.
 *
 * As coordenadas de origem são extraídas dos SVGs (viewBox 400x400)
 * e convertidas para o tamanho atual dos componentes (40x40).
 */

const SVG_SCALE = 0.1;
const COMPONENT_SIZE = 40;
const COMPONENT_CENTER = COMPONENT_SIZE / 2;

export interface TerminalDefinition {
  id: string;
  x: number;
  y: number;
}

export interface ComponentTerminal extends Point {
  componentId: string;
  terminalId: string;
}

const TERMINALS: Record<ComponentType, TerminalDefinition[]> = {
  resistor: [
    { id: '1', x: 24.19, y: 198.34 },
    { id: '2', x: 385.59, y: 198.59 },
  ],

  capacitor: [
    { id: '1', x: 20, y: 200 },
    { id: '2', x: 380, y: 200 },
  ],

  inductor: [
    { id: '1', x: 29.24, y: 192.65 },
    { id: '2', x: 372.24, y: 191.01 },
  ],

  diode: [
    { id: '1', x: 20, y: 200 },
    { id: '2', x: 380, y: 200 },
  ],

  dc_source: [
    { id: '1', x: 200, y: 20 },
    { id: '2', x: 200, y: 380 },
  ],

  ac_source: [
    { id: '1', x: 200, y: 20 },
    { id: '2', x: 200, y: 380 },
  ],

  current_source: [
    { id: '1', x: 200, y: 20 },
    { id: '2', x: 200, y: 380 },
  ],

  pwm_source: [
    { id: '1', x: 200, y: 20 },
    { id: '2', x: 200, y: 380 },
  ],

  gnd: [
    { id: '1', x: 200, y: 20 },
  ],
};

/**
 * Retorna os terminais locais de um tipo de componente,
 * já convertidos para a escala visual de 40x40.
 */
export function getLocalTerminals(
  type: ComponentType,
): TerminalDefinition[] {
  return TERMINALS[type].map((terminal) => ({
    id: terminal.id,
    x: terminal.x * SVG_SCALE,
    y: terminal.y * SVG_SCALE,
  }));
}

/**
 * Transforma um ponto local considerando:
 * 1. Espelhamento horizontal e vertical.
 * 2. Rotação no sentido horário.
 *
 * A transformação é feita em torno do centro do componente,
 * assim como no ComponentLayer.
 */
function transformTerminal(
  point: Point,
  component: CircuitComponent,
): Point {
  let x = point.x - COMPONENT_CENTER;
  let y = point.y - COMPONENT_CENTER;

  // Espelhamentos.
  if (component.flipX) x = -x;
  if (component.flipY) y = -y;

  // Rotação.
  const angle = ((component.rotation ?? 0) * Math.PI) / 180;
  const cos = Math.cos(angle);
  const sin = Math.sin(angle);

  const rotatedX = x * cos - y * sin;
  const rotatedY = x * sin + y * cos;

  // Centro global do componente.
  return {
    x: component.x + COMPONENT_CENTER + rotatedX,
    y: component.y + COMPONENT_CENTER + rotatedY,
  };
}

/**
 * Retorna as coordenadas globais de todos os terminais
 * de um componente posicionado no circuito.
 */
export function getComponentTerminals(
  component: CircuitComponent,
): ComponentTerminal[] {
  const localTerminals = getLocalTerminals(component.type);

  return localTerminals.map((terminal) => {
    const position = transformTerminal(terminal, component);

    return {
      componentId: component.id,
      terminalId: terminal.id,
      x: position.x,
      y: position.y,
    };
  });
}
