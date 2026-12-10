import { useGameStore } from './stores/useGameStore';
import { MainMenu } from './components/MainMenu/MainMenu';
import { GameScene } from './game/GameScene';
import { GameHUD } from './components/HUD/GameHUD';
import { MobileControls } from './game/mobile/MobileControls';
import { FullscreenAndOrientationGuard } from './game/mobile/FullscreenAndOrientation';
import { PuzzleAndInventoryModals } from './components/HUD/PuzzleAndInventoryModals';
import { PauseOverlay } from './components/PauseMenu/PauseOverlay';
import { GameResultsOverlay } from './components/GameResults/GameResultsOverlay';
import { AlgorithmVisOverlay } from './components/HUD/AlgorithmVisOverlay';
import { AlgorithmLaboratory } from './laboratory/AlgorithmLaboratory';
import { AutoDemoDirector } from './game/demo/AutoDemoDirector';

export function App() {
  const screen = useGameStore((s) => s.screen);

  if (screen === 'menu') {
    return <MainMenu />;
  }

  if (screen === 'laboratory') {
    return <AlgorithmLaboratory />;
  }

  if (screen === 'demo') {
    return <AutoDemoDirector />;
  }

  return (
    <div className="relative w-full h-screen overflow-hidden bg-[#080809] gameplay-touch-lock">
      <GameScene />
      <GameHUD />
      <MobileControls />
      <FullscreenAndOrientationGuard />
      <PuzzleAndInventoryModals />
      <AlgorithmVisOverlay />
      <PauseOverlay />
      <GameResultsOverlay />
    </div>
  );
}

export default App;
