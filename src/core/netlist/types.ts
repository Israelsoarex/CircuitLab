import type { Point } from '../../types/circuit';

export interface NetlistDiagnostic {
  severity: 'error' | 'warning';
  code: string;
  message: string;
  componentId?: string;
  terminalId?: string;
  wireId?: string;
}

export interface TerminalReference {
  componentId: string;
  componentLabel: string;
  terminalId: string;
  point: Point;
}

export interface ElectricalNet {
  id: string;
  nodeName: string;
  isGround: boolean;
  terminals: TerminalReference[];
  wireIds: string[];
}

export interface ExtractedTopology {
  nets: ElectricalNet[];
  terminalNodes: Record<string, string>;
  diagnostics: NetlistDiagnostic[];
}

export type SpiceAnalysis =
  | { type: 'op' }
  | {
      type: 'tran';
      step: number;
      stop: number;
      start?: number;
      maxStep?: number;
    }
  | {
      type: 'ac';
      sweep: 'dec' | 'oct' | 'lin';
      points: number;
      startFrequency: number;
      stopFrequency: number;
    };

export interface SpiceCompilerOptions {
  title?: string;
  analysis?: SpiceAnalysis;
  includeStatements?: string[];
  modelDefinitions?: string[];
}

export interface SpiceNetlistResult {
  netlist: string;
  topology: ExtractedTopology;
  diagnostics: NetlistDiagnostic[];
  valid: boolean;
}
