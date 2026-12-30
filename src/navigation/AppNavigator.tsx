
import React, { useState } from 'react';

import HomeScreen from '../screens/HomeScreen';
import EditorScreen from '../screens/EditorScreen';

export default function AppNavigator() {
  const [currentScreen, setCurrentScreen] = useState<'home' | 'editor'>('home');

  if (currentScreen === 'editor') {
    return (
      <EditorScreen
        onBack={() => setCurrentScreen('home')}
      />
    );
  }

  return (
    <HomeScreen
      onNewProject={() => setCurrentScreen('editor')}
    />
  );
}
