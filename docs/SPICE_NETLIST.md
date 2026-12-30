# CircuitLab SPICE netlist compiler

The first netlist compiler is a pure TypeScript layer. It does not execute ngspice.

## Current pipeline

`CircuitComponent[] + Wire[]`
→ `extractElectricalNets()`
→ `compileSpiceNetlist()`
→ SPICE text + diagnostics

## Connectivity policy

- Every wire polyline is continuous.
- Different wire objects connect when an endpoint touches another wire (at an endpoint or along a segment).
- Interior-to-interior crossings are not connected, even if the paths cross geometrically.
- Component terminals are matched against the grid-snapped wire endpoint used by the current editor.
- Component terminals connect only at wire endpoints.
- Every GND symbol maps to the global SPICE node `0`.

This uses the existing component terminal geometry in
`src/core/circuit/terminalGeometry.ts`.

## Supported component statements

- Resistor: `Rname n1 n2 resistance`
- Capacitor: `Cname n1 n2 capacitance`
- Inductor: `Lname n1 n2 inductance`
- DC voltage source: `Vname n+ n- DC value`
- AC voltage source: `Vname n+ n- SIN(offset amplitude frequency delay damping phase)`
- DC current source: `Iname n+ n- DC value`
- PWM source: `Vname n+ n- PULSE(...)`
- Diode: `Dname nA nK model`

The current diode default is a generic 1N4148-like approximation. It is not a
manufacturer-qualified model. Supply a vendor model through
`SpiceCompilerOptions.modelDefinitions` for accurate work.

For AC analysis, AC voltage sources also receive a small-signal `AC` magnitude
and phase value. A circuit without a GND symbol receives a warning because
ngspice may report a singular matrix for a floating circuit.

## Example

```ts
import { compileSpiceNetlist } from '../core/netlist';

const result = compileSpiceNetlist(components, wires, {
  title: 'RC transient test',
  analysis: {
    type: 'tran',
    step: 1e-6,
    stop: 0.02,
  },
});

if (!result.valid) {
  console.warn(result.diagnostics);
} else {
  console.log(result.netlist);
}
```

## ngspice execution boundary

This module only compiles the netlist. It does not claim to execute ngspice.
The Android runtime still needs a native ngspice build (NDK/JNI or a maintained
native module), and the Expo app will need a development build rather than
Expo Go. The backend should consume the generated netlist through a separate
interface and return structured vectors and diagnostics.

## Known limitations for this first increment

- No native ngspice runner is included.
- No imported `.MODEL`, `.SUBCKT`, or `.LIB` registry is included yet.
- The editor's current component state is partly held locally in EditorScreen;
  the caller must pass the current component array and the circuitStore wires.
- Transformer, BJT, MOSFET, IC subcircuits, and controlled sources are not
  implemented in this first increment.
