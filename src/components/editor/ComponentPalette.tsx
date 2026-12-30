
import React from 'react';

import {
  View,
  Text,
  ScrollView,
  Pressable,
  StyleSheet,
} from 'react-native';

import type { SvgProps } from 'react-native-svg';

import ACSource from '../../../assets/components/ac_power_source.svg';
import Capacitor from '../../../assets/components/capacitor.svg';
import CurrentSource from '../../../assets/components/dc_current_source.svg';
import Diode from '../../../assets/components/diode.svg';
import DCSource from '../../../assets/components/dc_power_source.svg';
import GND from '../../../assets/components/gnd.svg';
import Inductor from '../../../assets/components/inductor.svg';
import PWMSource from '../../../assets/components/pwm_source.svg';
import Resistor from '../../../assets/components/resistor.svg';

type ComponentType =
  | 'ac_source'
  | 'capacitor'
  | 'current_source'
  | 'diode'
  | 'dc_source'
  | 'gnd'
  | 'inductor'
  | 'pwm_source'
  | 'resistor';

type ComponentItem = {
  id: ComponentType;
  label: string;
  Icon: React.FC<SvgProps>;
};

const COMPONENTS: ComponentItem[] = [
  { id: 'ac_source', label: 'AC', Icon: ACSource },
  { id: 'dc_source', label: 'DC', Icon: DCSource },
  { id: 'current_source', label: 'Corrente', Icon: CurrentSource },
  { id: 'resistor', label: 'Resistor', Icon: Resistor },
  { id: 'capacitor', label: 'Capacitor', Icon: Capacitor },
  { id: 'inductor', label: 'Indutor', Icon: Inductor },
  { id: 'diode', label: 'Diodo', Icon: Diode },
  { id: 'pwm_source', label: 'PWM', Icon: PWMSource },
  { id: 'gnd', label: 'GND', Icon: GND },
];

interface ComponentPaletteProps {
  selected: ComponentType | null;
  onSelect: (id: ComponentType) => void;
}

export type { ComponentType };

export default function ComponentPalette({
  selected,
  onSelect,
}: ComponentPaletteProps) {
  return (
    <View style={styles.container}>
      <ScrollView
        horizontal
        showsHorizontalScrollIndicator={false}
        contentContainerStyle={styles.content}
        keyboardShouldPersistTaps="handled"
      >
        {COMPONENTS.map((item) => {
          const active = selected === item.id;
          const Icon = item.Icon;

          return (
            <Pressable
              key={item.id}
              onPress={() => onSelect(item.id)}
              style={[
                styles.item,
                active && styles.activeItem,
              ]}
            >
              <Icon width={34} height={34} />

              <Text style={styles.label}>
                {item.label}
              </Text>
            </Pressable>
          );
        })}
      </ScrollView>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    height: 82,
    backgroundColor: '#303030',
    borderBottomWidth: 1,
    borderBottomColor: '#454545',
  },

  content: {
    alignItems: 'center',
    paddingHorizontal: 10,
    gap: 8,
  },

  item: {
    width: 66,
    height: 72,
    alignItems: 'center',
    justifyContent: 'center',
    borderRadius: 8,
    gap: 3,
  },

  activeItem: {
    backgroundColor: '#155A91',
  },

  label: {
    color: '#D5DCE5',
    fontSize: 10,
  },
});
