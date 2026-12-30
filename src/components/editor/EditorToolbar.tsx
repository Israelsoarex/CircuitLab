
import React from 'react';
import {
  View,
  Text,
  Pressable,
  StyleSheet,
} from 'react-native';

export type EditorTool = 'select' | 'hand';

interface EditorToolbarProps {
  activeTool: EditorTool;
  onChangeTool: (tool: EditorTool) => void;
}

export default function EditorToolbar({
  activeTool,
  onChangeTool,
}: EditorToolbarProps) {
  return (
    <View style={styles.container}>
      <Pressable
        style={[
          styles.tool,
          activeTool === 'select' && styles.activeTool,
        ]}
        onPress={() => onChangeTool('select')}
      >
        <Text style={styles.toolText}>↖ Selecionar</Text>
      </Pressable>

      <Pressable
        style={[
          styles.tool,
          activeTool === 'hand' && styles.activeTool,
        ]}
        onPress={() => onChangeTool('hand')}
      >
        <Text style={styles.toolText}>✋ Mão</Text>
      </Pressable>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flexDirection: 'row',
    padding: 10,
    gap: 10,
    backgroundColor: '#111E30',
    borderBottomWidth: 1,
    borderBottomColor: '#29394D',
  },
  tool: {
    paddingHorizontal: 15,
    paddingVertical: 10,
    borderRadius: 8,
    backgroundColor: '#1B2B40',
  },
  activeTool: {
    backgroundColor: '#155A91',
    borderWidth: 1,
    borderColor: '#70B9FF',
  },
  toolText: {
    color: '#FFFFFF',
    fontSize: 12,
  },
});
