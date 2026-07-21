import { useEffect, useRef, useState, useCallback } from "react";
import { GameEngine } from "../game/engine";
import type { GameConfig, PerkChoice, WeaponId } from "../game/types";
import { WEAPONS } from "../game/constants";

interface Props {
  config: GameConfig;
  onExit: () => void;
}

interface HudState {
  hp: number;
  maxHp: number;
  ammo: number;
  magSize: number;
  reloading: boolean;
  reloadProgress: number;
  score: number;
  wave: number;
  maxWaves: number;
  botsAlive: number;
  botsTotal: number;
  combo: number;
  mapName: string;
  weapon: WeaponId;
}

export default function GameScreen({ config, onExit }: Props) {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const engineRef = useRef<GameEngine | null>(null);
  const [hud, setHud] = useState<HudState>({
    hp: 100,
    maxHp: 100,
    ammo: 12,
    magSize: 12,
    reloading: false,
    reloadProgress: 1,
    score: 0,
    wave: 0,
    maxWaves: 8,
    botsAlive: 0,
    botsTotal: 0,
    combo: 0,
    mapName: "Arena",
    weapon: "pistol",
  });
  const [paused, setPaused] = useState(false);
  const [muted, setMuted] = useState(false);
  const [perkChoices, setPerkChoices] = useState<PerkChoice[]>([]);
  const [activePerk, setActivePerk] = useState("");
  const [over, setOver] = useState<{ won: boolean; score: number; wave: number } | null>(null);
  const ru = config.language === "ru";
  const t = {
    wave: ru ? "ВОЛНА" : "WAVE",
    enemies: ru ? "ВРАГИ" : "ENEMIES",
    pause: ru ? "ПАУЗА" : "PAUSE",
    soundOn: ru ? "ЗВУК ВКЛ" : "SOUND ON",
    soundOff: ru ? "ЗВУК ВЫКЛ" : "SOUND OFF",
    reload: ru ? "ПЕРЕЗАРЯДКА" : "RELOADING",
    cleared: ru ? "ВОЛНА ЗАЧИЩЕНА" : "WAVE CLEARED",
    choose: ru ? "ВЫБЕРИТЕ ПЕРК" : "CHOOSE A PERK",
    perkNote: ru ? "Игра остановлена. Перк действует только следующую волну." : "The arena is paused. Your perk lasts for the next wave only.",
    select: ru ? "ВЫБРАТЬ" : "SELECT",
    paused: ru ? "ПАУЗА" : "PAUSED",
    resume: ru ? "ПРОДОЛЖИТЬ" : "RESUME",
    restart: ru ? "ЗАНОВО" : "RESTART",
    quit: ru ? "В МЕНЮ" : "QUIT TO MENU",
    victory: ru ? "ПОБЕДА!" : "VICTORY!",
    died: ru ? "ВЫ ПОГИБЛИ" : "YOU DIED",
    score: ru ? "ИТОГОВЫЙ СЧЕТ" : "FINAL SCORE",
    playAgain: ru ? "ЕЩЕ РАЗ" : "PLAY AGAIN",
    mainMenu: ru ? "ГЛАВНОЕ МЕНЮ" : "MAIN MENU",
  };

  // refs to avoid stale closures in callbacks
  const pausedRef = useRef(false);
  const overRef = useRef(false);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const engine = new GameEngine(canvas, config, {
      onHealth: (hp, max) =>
        setHud((s) => (s.hp === hp && s.maxHp === max ? s : { ...s, hp, maxHp: max })),
      onAmmo: (ammo, magSize, reloading, reloadProgress) =>
        setHud((s) =>
          s.ammo === ammo &&
          s.magSize === magSize &&
          s.reloading === reloading &&
          s.reloadProgress === reloadProgress
            ? s
            : { ...s, ammo, magSize, reloading, reloadProgress }
        ),
      onScore: (score) => setHud((s) => (s.score === score ? s : { ...s, score })),
      onWave: (wave, maxWaves) =>
        setHud((s) => (s.wave === wave && s.maxWaves === maxWaves ? s : { ...s, wave, maxWaves })),
      onBots: (alive, total) =>
        setHud((s) =>
          s.botsAlive === alive && s.botsTotal === total ? s : { ...s, botsAlive: alive, botsTotal: total }
        ),
      onCombo: (combo) => setHud((s) => (s.combo === combo ? s : { ...s, combo })),
      onMap: (mapName) => setHud((s) => (s.mapName === mapName ? s : { ...s, mapName })),
      onWeapon: (weapon) => setHud((s) => (s.weapon === weapon ? s : { ...s, weapon })),
      onPerkChoices: (choices) => {
        setPerkChoices(choices);
        if (choices.length > 0) setActivePerk("");
      },
      onGameOver: (won, score, wave) => {
        overRef.current = true;
        setOver({ won, score, wave });
      },
    });
    engineRef.current = engine;
    engine.start();
    return () => {
      engine.stop();
      engineRef.current = null;
    };
  }, [config]);

  const togglePause = useCallback(() => {
    if (overRef.current) return;
    const next = !pausedRef.current;
    pausedRef.current = next;
    setPaused(next);
    engineRef.current?.setPaused(next);
  }, []);

  const restart = useCallback(() => {
    overRef.current = false;
    pausedRef.current = false;
    setOver(null);
    setPaused(false);
    setPerkChoices([]);
    setActivePerk("");
    engineRef.current?.restart();
  }, []);

  // Esc to pause
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.code === "Escape") {
        e.preventDefault();
        togglePause();
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [togglePause]);

  const hpPct = hud.hp / hud.maxHp;
  const hpColor =
    hpPct > 0.66 ? "#22c55e" : hpPct > 0.33 ? "#eab308" : "#ef4444";

  return (
    <div className="relative flex h-screen w-screen items-center justify-center overflow-hidden bg-black">
      {/* Canvas wrapper maintaining 16:9 */}
      <div
        className="relative"
        style={{
          width: "min(100vw, calc(100vh * 16 / 9))",
          height: "min(100vh, calc(100vw * 9 / 16))",
        }}
      >
        <canvas
          ref={canvasRef}
          className="h-full w-full"
          style={{ imageRendering: "pixelated", cursor: "none" }}
        />

        {/* HUD overlay */}
        <div className="pointer-events-none absolute inset-0 select-none font-mono text-white">
          {/* Top bar */}
          <div className="absolute left-0 right-0 top-0 flex items-start justify-between p-2 sm:p-3">
            {/* Health */}
            <div className="flex flex-col gap-1">
              <div className="flex items-center gap-2">
                <span className="text-[10px] font-bold tracking-widest text-red-300 drop-shadow sm:text-xs">
                  HP
                </span>
                <div className="h-3 w-28 border-2 border-black/70 bg-black/50 sm:w-40">
                  <div
                    className="h-full transition-all duration-150"
                    style={{ width: `${hpPct * 100}%`, backgroundColor: hpColor }}
                  />
                </div>
                <span className="text-[10px] font-bold drop-shadow sm:text-xs">
                  {Math.ceil(hud.hp)}
                </span>
              </div>
              <AbilityIndicators engineRef={engineRef} ru={ru} />
            </div>

            {/* Wave + score */}
            <div className="flex flex-col items-center gap-0.5">
              <div className="rounded border-2 border-black/70 bg-black/50 px-2 py-0.5 text-center">
                <span className="text-[10px] font-bold tracking-widest text-yellow-300 sm:text-xs">
                  {t.wave} {hud.wave}/{hud.maxWaves}
                </span>
              </div>
              <div className="text-sm font-bold text-yellow-200 drop-shadow sm:text-lg">
                {hud.score.toLocaleString()}
              </div>
              <div className="text-[8px] font-bold tracking-widest text-cyan-200/80 sm:text-[9px]">
                {localizedMap(hud.mapName, ru).toUpperCase()}
              </div>
              {hud.combo >= 2 && (
                <div className="animate-pulse text-[10px] font-bold text-orange-400 sm:text-xs">
                  COMBO x{hud.combo}
                </div>
              )}
            </div>

            {/* Bots remaining */}
            <div className="flex flex-col items-end gap-1">
              <div className="rounded border-2 border-black/70 bg-black/50 px-2 py-0.5 text-right">
                <span className="text-[10px] font-bold tracking-widest text-red-300 sm:text-xs">
                  {t.enemies} {hud.botsAlive}
                </span>
              </div>
              <button
                onClick={togglePause}
                className="pointer-events-auto rounded border-2 border-white/30 bg-black/50 px-2 py-0.5 text-[10px] font-bold text-white/80 hover:bg-white/20 sm:text-xs"
              >
                II {t.pause}
              </button>
              <button
                onClick={() => {
                  const e = engineRef.current;
                  if (!e) return;
                  e.sound.enabled = !e.sound.enabled;
                  setMuted(!e.sound.enabled);
                }}
                className="pointer-events-auto rounded border-2 border-white/30 bg-black/50 px-2 py-0.5 text-[10px] font-bold text-white/80 hover:bg-white/20 sm:text-xs"
              >
                {muted ? t.soundOff : t.soundOn}
              </button>
              {config.online && <NetworkStatus engineRef={engineRef} room={config.roomId} ru={ru} />}
            </div>
          </div>

          {/* Bottom: ammo */}
          <div className="absolute bottom-0 left-0 right-0 flex items-end justify-between p-2 sm:p-3">
            <div className="flex flex-col gap-1">
              <div className="rounded border-2 border-black/70 bg-black/50 px-2 py-1">
                <div className="text-[9px] font-bold tracking-widest text-cyan-300 sm:text-[10px]">
                  {WEAPONS[hud.weapon].name.toUpperCase()}
                </div>
                <div className="flex items-baseline gap-1">
                  {hud.reloading ? (
                    <span className="text-xs font-bold text-orange-400 sm:text-sm">
                      {t.reload}
                    </span>
                  ) : (
                    <>
                      <span className="text-lg font-bold leading-none sm:text-2xl">
                        {hud.ammo}
                      </span>
                      <span className="text-[10px] text-white/60 sm:text-xs">
                        /{hud.magSize}
                      </span>
                    </>
                  )}
                </div>
                {hud.reloading && (
                  <div className="mt-1 h-1.5 w-full border border-black/50 bg-black/50">
                    <div
                      className="h-full bg-orange-400 transition-all"
                      style={{ width: `${hud.reloadProgress * 100}%` }}
                    />
                  </div>
                )}
              </div>
            </div>
              <div className="hidden text-right text-[9px] leading-tight text-white/50 sm:block sm:text-[10px]">
                <div>{ru ? "WASD ДВИЖЕНИЕ · SPACE ПРЫЖОК" : "WASD MOVE · SPACE JUMP (x2)"}</div>
                <div>{ru ? "SHIFT РЫВОК | S ПОДКАТ / УДАР" : "SHIFT DASH | S SLIDE / AIR SLAM"}</div>
                <div>{ru ? "E УДАР | Q ГРАНАТА | R ПЕРЕЗАРЯДКА" : "E MELEE | Q GRENADE | R RELOAD"}</div>
                <div>{ru ? "МЫШЬ ПРИЦЕЛ | ЛКМ ОГОНЬ" : "MOUSE AIM | CLICK SHOOT"}</div>
                {activePerk && (
                  <div className="mt-1 text-[9px] font-bold text-green-300">ROUND PERK: {activePerk}</div>
                )}
              </div>
          </div>
        </div>

        {perkChoices.length > 0 && !over && (
          <div className="absolute inset-0 z-30 flex flex-col items-center justify-center bg-[#090714]/90 p-5 backdrop-blur-sm">
            <div className="mb-1 font-mono text-[10px] font-bold tracking-[0.35em] text-green-300">{t.cleared}</div>
            <h2 className="mb-2 text-center font-mono text-2xl font-black tracking-wider text-white sm:text-4xl">{t.choose}</h2>
            <p className="mb-5 max-w-md text-center font-mono text-[10px] text-white/55 sm:text-xs">
              {t.perkNote}
            </p>
            <div className="grid w-full max-w-2xl grid-cols-1 gap-3 sm:grid-cols-3">
              {perkChoices.map((perk, index) => (
                <button
                  key={perk.id}
                  onClick={() => {
                    engineRef.current?.choosePerk(perk.id);
                    setActivePerk(perkText(perk.id, ru).label);
                  }}
                  className="group border-2 border-white/20 bg-black/50 p-4 text-left font-mono transition-all hover:-translate-y-1 hover:border-green-300 hover:bg-green-300/10"
                >
                  <div className="mb-5 text-[10px] text-white/30">0{index + 1}</div>
                  <div className="text-sm font-black tracking-wider text-green-300 sm:text-base">{perkText(perk.id, ru).label}</div>
                  <div className="mt-2 text-[10px] leading-relaxed text-white/55">{perkText(perk.id, ru).desc}</div>
                  <div className="mt-4 text-[9px] font-bold text-white/30 group-hover:text-green-200">{t.select}</div>
                </button>
              ))}
            </div>
          </div>
        )}

        {/* Pause overlay */}
        {paused && !over && (
          <Overlay>
            <h2 className="mb-1 text-2xl font-bold tracking-widest text-yellow-300 sm:text-4xl">
              {t.paused}
            </h2>
            <p className="mb-4 text-xs text-white/60 sm:text-sm">{ru ? "Можно перевести дух." : "Take a breather."}</p>
            <div className="flex flex-col gap-2">
              <MenuButton onClick={togglePause}>{t.resume}</MenuButton>
              <MenuButton onClick={restart} variant="secondary">
                {t.restart}
              </MenuButton>
              <MenuButton onClick={onExit} variant="ghost">
                {t.quit}
              </MenuButton>
            </div>
          </Overlay>
        )}

        {/* Game over overlay */}
        {over && (
          <Overlay>
            <h2
              className={`mb-2 text-3xl font-bold tracking-widest sm:text-5xl ${
                over.won ? "text-green-400" : "text-red-500"
              }`}
            >
              {over.won ? t.victory : t.died}
            </h2>
            <p className="mb-1 text-sm text-white/70 sm:text-base">
              {over.won ? (ru ? "Все волны зачищены!" : "You cleared all waves!") : (ru ? "Охотники оказались сильнее." : "The hunters got you.")}
            </p>
            <div className="mb-4 mt-2 rounded border-2 border-white/20 bg-black/40 px-6 py-3 text-center">
              <div className="text-[10px] tracking-widest text-white/50">{t.score}</div>
              <div className="text-2xl font-bold text-yellow-300 sm:text-3xl">
                {over.score.toLocaleString()}
              </div>
              <div className="text-[10px] text-white/50">
                Reached wave {over.wave}/{hud.maxWaves}
              </div>
            </div>
            <div className="flex flex-col gap-2">
              <MenuButton onClick={restart}>{t.playAgain}</MenuButton>
              <MenuButton onClick={onExit} variant="ghost">
                {t.mainMenu}
              </MenuButton>
            </div>
          </Overlay>
        )}
      </div>
    </div>
  );
}

function AbilityIndicators({
  engineRef,
  ru,
}: {
  engineRef: React.MutableRefObject<GameEngine | null>;
  ru: boolean;
}) {
  const [state, setState] = useState({ dash: 1, melee: 1, grenade: 1 });
  useEffect(() => {
    let raf = 0;
    const tick = () => {
      const e = engineRef.current;
      if (e) {
        const next = {
          dash: Math.max(0, Math.min(1, 1 - e.player.dashCooldown / 38)),
          melee: Math.max(0, Math.min(1, 1 - e.player.meleeCooldown / 32)),
          grenade: Math.max(0, Math.min(1, 1 - e.player.grenadeCooldown / 210)),
        };
        setState((prev) =>
          Math.abs(prev.dash - next.dash) < 0.01 &&
          Math.abs(prev.melee - next.melee) < 0.01 &&
          Math.abs(prev.grenade - next.grenade) < 0.01
            ? prev
            : next
        );
      }
      raf = requestAnimationFrame(tick);
    };
    raf = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(raf);
  }, [engineRef]);
  return (
    <div className="flex flex-col gap-0.5">
      <Ability label={ru ? "SHIFT РЫВОК" : "SHIFT DASH"} value={state.dash} color="#22d3ee" />
      <Ability label={ru ? "E УДАР" : "E KICK"} value={state.melee} color="#facc15" />
      <Ability label={ru ? "Q ГРАНАТА" : "Q GRENADE"} value={state.grenade} color="#4ade80" />
    </div>
  );
}

function NetworkStatus({ engineRef, room, ru }: { engineRef: React.MutableRefObject<GameEngine | null>; room: string; ru: boolean }) {
  const [players, setPlayers] = useState(1);
  useEffect(() => {
    const id = window.setInterval(() => setPlayers(1 + (engineRef.current?.remotePlayers.size ?? 0)), 500);
    return () => window.clearInterval(id);
  }, [engineRef]);
  return <div className="border border-green-400/40 bg-green-400/10 px-2 py-1 text-[8px] font-bold tracking-wider text-green-300">ONLINE · {room} · {players} {ru ? "ИГР." : "P"}</div>;
}

function Ability({ label, value, color }: { label: string; value: number; color: string }) {
  return (
    <div className="flex items-center gap-1">
      <span className="w-14 text-[7px] font-bold tracking-wider text-white/70 sm:w-16 sm:text-[8px]">
        {label}
      </span>
      <div className="h-1.5 w-12 border border-black/70 bg-black/50 sm:w-16">
        <div className="h-full" style={{ width: `${value * 100}%`, backgroundColor: color }} />
      </div>
    </div>
  );
}

function perkText(id: string, ru: boolean) {
  const perks: Record<string, { en: [string, string]; ru: [string, string] }> = {
    speed: { en: ["QUICK FEET", "+28% run speed and +18% jump height"], ru: ["БЫСТРЫЕ ЛАПЫ", "+28% к скорости и +18% к высоте прыжка"] },
    shield: { en: ["IRON HIDE", "+40 maximum HP and an instant heal"], ru: ["ЖЕЛЕЗНАЯ ШКУРА", "+40 максимального здоровья и лечение"] },
    blast: { en: ["FIRESTORM", "+55% grenade and launcher blast radius"], ru: ["ОГНЕННЫЙ ШТОРМ", "+55% к радиусу взрывов"] },
    focus: { en: ["SHARP EYE", "Tighter spread and +25% projectile speed"], ru: ["ОСТРЫЙ ГЛАЗ", "Меньше разброс и +25% скорости пуль"] },
    haste: { en: ["QUICK DRAW", "45% faster reload and dash recovery"], ru: ["БЫСТРАЯ РУКА", "Перезарядка и рывок быстрее на 45%"] },
    fury: { en: ["WILD FURY", "+38% damage from all attacks"], ru: ["ДИКАЯ ЯРОСТЬ", "+38% урона от всех атак"] },
  };
  const value = perks[id] ?? perks.speed;
  const selected = ru ? value.ru : value.en;
  return { label: selected[0], desc: selected[1] };
}

function localizedMap(name: string, ru: boolean) {
  if (!ru) return name;
  const names: Record<string, string> = {
    "Hearthwood Village": "Деревня Хартвуд",
    "Neon Megacity": "Неоновый мегаполис",
    "Titan Foundry": "Завод Титан",
    "Aether Sky Isles": "Небесные острова Эфира",
  };
  return names[name] ?? name;
}

function Overlay({ children }: { children: React.ReactNode }) {
  return (
    <div className="absolute inset-0 flex flex-col items-center justify-center bg-black/70 backdrop-blur-sm">
      {children}
    </div>
  );
}

function MenuButton({
  children,
  onClick,
  variant = "primary",
}: {
  children: React.ReactNode;
  onClick: () => void;
  variant?: "primary" | "secondary" | "ghost";
}) {
  const base =
    "pointer-events-auto min-w-[180px] rounded border-2 px-6 py-2 font-mono text-sm font-bold tracking-widest transition-all active:translate-y-0.5 sm:text-base";
  const styles =
    variant === "primary"
      ? "border-yellow-300 bg-yellow-400 text-black hover:bg-yellow-300"
      : variant === "secondary"
      ? "border-cyan-300 bg-cyan-500 text-black hover:bg-cyan-400"
      : "border-white/30 bg-transparent text-white/70 hover:bg-white/10";
  return (
    <button onClick={onClick} className={`${base} ${styles}`}>
      {children}
    </button>
  );
}
