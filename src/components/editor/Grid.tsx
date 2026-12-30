
import React from 'react';

import Svg, {
  Path,
  Rect,
} from 'react-native-svg';

import Animated, {
  useAnimatedProps,
  type SharedValue,
} from 'react-native-reanimated';

const AnimatedPath =
  Animated.createAnimatedComponent(Path);

const AnimatedRect =
  Animated.createAnimatedComponent(Rect);

const COLUMNS = 24;
const ROWS = 16;
const SUBDIVISIONS = 4;
const UNIT_SIZE = 10;

export const GRID_WIDTH =
  COLUMNS * SUBDIVISIONS * UNIT_SIZE;

export const GRID_HEIGHT =
  ROWS * SUBDIVISIONS * UNIT_SIZE;

function createGridPath() {
  let path = '';

  for (let x = UNIT_SIZE; x < GRID_WIDTH; x += UNIT_SIZE) {
    path += `M ${x} 0 V ${GRID_HEIGHT} `;
  }

  for (let y = UNIT_SIZE; y < GRID_HEIGHT; y += UNIT_SIZE) {
    path += `M 0 ${y} H ${GRID_WIDTH} `;
  }

  return path;
}

const gridPath = createGridPath();

interface GridProps {
  zoom: SharedValue<number>;
}

export default function Grid({ zoom }: GridProps) {

  // Compensa a espessura durante o zoom.
  const animatedPathProps = useAnimatedProps(() => ({
    strokeWidth: 0.7 / zoom.value,
  }));

  const animatedBorderProps = useAnimatedProps(() => ({
    strokeWidth: 0.8 / zoom.value,
  }));

  return (
    <Svg
      width={GRID_WIDTH}
      height={GRID_HEIGHT}
      viewBox={`0 0 ${GRID_WIDTH} ${GRID_HEIGHT}`}
    >
      <AnimatedPath
        d={gridPath}
        stroke="#7890AA"
        strokeOpacity={0.27}
        fill="none"
        animatedProps={animatedPathProps}
      />

      <AnimatedRect
        x={0.4}
        y={0.4}
        width={GRID_WIDTH - 0.8}
        height={GRID_HEIGHT - 0.8}
        stroke="#91AFCB"
        strokeOpacity={0.75}
        fill="none"
        animatedProps={animatedBorderProps}
      />
    </Svg>
  );
}
