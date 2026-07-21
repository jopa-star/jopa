import { useState } from "react";
import Menu from "./components/Menu";
import GameScreen from "./components/GameScreen";
import type { GameConfig } from "./game/types";

export default function App() {
  const [config, setConfig] = useState<GameConfig | null>(null);

  if (!config) {
    return <Menu onStart={(c) => setConfig(c)} />;
  }

  return (
    <GameScreen
      key={`${config.difficulty}-${config.map}-${config.enemyMode}-${config.online}-${config.language}-${config.roomId}`}
      config={config}
      onExit={() => setConfig(null)}
    />
  );
}
