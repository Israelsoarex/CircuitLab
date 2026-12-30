import { create } from 'zustand';

type EditorTool = 'select' | 'wire' | 'component';

interface EditorState {
  selectedComponentId: string | null;
  activeTool: EditorTool;
  zoom: number;
  isGridVisible: boolean;

  selectComponent: (id: string | null) => void;
  setActiveTool: (tool: EditorTool) => void;
  setZoom: (zoom: number) => void;
  toggleGrid: () => void;
}

export const useEditorStore = create<EditorState>((set) => ({
  selectedComponentId: null,
  activeTool: 'select',
  zoom: 1,
  isGridVisible: true,

  selectComponent: (id) =>
    set({ selectedComponentId: id }),

  setActiveTool: (tool) =>
    set({ activeTool: tool }),

  setZoom: (zoom) =>
    set({ zoom }),

  toggleGrid: () =>
    set((state) => ({
      isGridVisible: !state.isGridVisible,
    })),
}));