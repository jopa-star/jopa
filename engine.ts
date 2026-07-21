import { useEffect, useMemo, useState } from "react";
import type { GameConfig, Language } from "../game/types";

interface Props { onStart: (config: GameConfig) => void }
const makeRoom = () => Math.random().toString(36).slice(2, 7).toUpperCase();

export default function Menu({ onStart }: Props) {
  const [language, setLanguage] = useState<Language>("ru");
  const [difficulty, setDifficulty] = useState<GameConfig["difficulty"]>("normal");
  const [map, setMap] = useState<GameConfig["map"]>("random");
  const [enemyMode, setEnemyMode] = useState<GameConfig["enemyMode"]>("mixed");
  const [online, setOnline] = useState(false);
  const [onlineAction, setOnlineAction] = useState<"host" | "join">("host");
  const [roomId, setRoomId] = useState(makeRoom);
  const [playerName, setPlayerName] = useState(() => `FOX-${Math.floor(100 + Math.random() * 900)}`);
  const [tick, setTick] = useState(0);

  useEffect(() => {
    const id = window.setInterval(() => setTick((value) => value + 1), 80);
    return () => window.clearInterval(id);
  }, []);

  const ru = language === "ru";
  const copy = useMemo(() => ({
    subtitle: ru ? "ПАРКУР · ШУТЕР · АРЕНА" : "PARKOUR · SHOOTER · ARENA",
    difficulty: ru ? "СЛОЖНОСТЬ" : "DIFFICULTY",
    mode: ru ? "РЕЖИМ ИГРЫ" : "GAME MODE",
    enemies: ru ? "ПРОТИВНИКИ И ГЕРОЙ" : "ENEMIES AND HERO",
    map: ru ? "КАРТА" : "MAP",
    offline: ru ? "ОДИНОЧНАЯ ИГРА" : "SOLO RUN",
    online: ru ? "ОНЛАЙН КОМНАТА" : "ONLINE ROOM",
    host: ru ? "СОЗДАТЬ" : "CREATE",
    join: ru ? "ВОЙТИ" : "JOIN",
    name: ru ? "ИМЯ ИГРОКА" : "PLAYER NAME",
    room: ru ? "КОД КОМНАТЫ" : "ROOM CODE",
    start: online ? (onlineAction === "host" ? (ru ? "СОЗДАТЬ И ИГРАТЬ" : "CREATE AND PLAY") : (ru ? "ВОЙТИ В КОМНАТУ" : "JOIN ROOM")) : (ru ? "НАЧАТЬ ИГРУ" : "START GAME"),
    loot: ru ? "ВЫ НАЧИНАЕТЕ С ПИСТОЛЕТОМ. МОЩНОЕ ОРУЖИЕ НУЖНО НАЙТИ НА КАРТЕ." : "YOU START WITH A PISTOL. POWERFUL WEAPONS MUST BE FOUND IN THE ARENA.",
    network: ru ? "Код комнаты работает через WebRTC. Хост сначала создаёт комнату, остальные вводят его код." : "Room codes use WebRTC. The host creates first, then others enter the code.",
  }), [online, onlineAction, ru]);

  const start = () => {
    const normalizedRoom = online ? roomId.trim().toUpperCase() : "";
    if (online && !normalizedRoom) return;
    onStart({ difficulty, map, online, enemyMode, language, roomId: normalizedRoom, playerName: playerName.trim() || "PLAYER", isHost: onlineAction === "host" });
  };

  return (
    <main className="relative h-screen overflow-y-auto bg-[#10091f] px-4 py-5 text-white">
      <div className="pointer-events-none fixed inset-0 overflow-hidden">
        <div className="absolute inset-0 bg-[radial-gradient(circle_at_50%_0%,#51245f_0%,transparent_48%)]" />
        {Array.from({ length: 48 }).map((_, index) => <i key={index} className="absolute h-[2px] w-[2px] bg-white" style={{ left: `${(index * 137.5) % 100}%`, top: `${(index * 71.3) % 70}%`, opacity: 0.2 + ((Math.sin(tick * 0.3 + index) + 1) / 2) * 0.65 }} />)}
        <div className="absolute bottom-0 left-0 h-32 w-full bg-[linear-gradient(155deg,transparent_35%,#1f1534_36%)]" />
      </div>

      <div className="relative mx-auto max-w-5xl">
        <header className="mb-5 flex items-start justify-between border-b border-white/10 pb-4">
          <div>
            <div className="flex items-end gap-3"><FoxMark tick={tick} /><h1 className="font-mono text-4xl font-black tracking-tighter text-orange-300 drop-shadow-[3px_3px_0_#000] sm:text-6xl">WILD<span className="text-red-500">TAILS</span></h1></div>
            <p className="mt-1 font-mono text-[10px] tracking-[0.28em] text-cyan-200 sm:text-xs">{copy.subtitle}</p>
          </div>
          <button onClick={() => setLanguage((value) => value === "ru" ? "en" : "ru")} className="border border-white/25 bg-black/30 px-3 py-2 font-mono text-xs font-black hover:border-orange-300">{ru ? "RU / EN" : "EN / RU"}</button>
        </header>

        <div className="grid gap-5 lg:grid-cols-[1.05fr_.95fr]">
          <div className="space-y-4">
            <Section title={copy.mode}><div className="grid grid-cols-2 gap-2"><Choice active={!online} onClick={() => setOnline(false)} title={copy.offline} desc={ru ? "Волны против ИИ" : "Wave combat versus AI"} color="cyan" /><Choice active={online} onClick={() => setOnline(true)} title={copy.online} desc={ru ? "Комната по коду" : "Room with a code"} color="green" /></div></Section>

            {online && <section className="border-l-2 border-green-400 bg-green-400/5 p-4 font-mono">
              <div className="mb-3 grid grid-cols-2 gap-2"><button onClick={() => { setOnlineAction("host"); setRoomId(makeRoom()); }} className={onlineAction === "host" ? activeTab : tab}>{copy.host}</button><button onClick={() => { setOnlineAction("join"); setRoomId(""); }} className={onlineAction === "join" ? activeTab : tab}>{copy.join}</button></div>
              <label className="mb-1 block text-[9px] tracking-widest text-white/45">{copy.name}</label><input value={playerName} onChange={(event) => setPlayerName(event.target.value.slice(0, 14))} className="mb-3 w-full border border-white/20 bg-black/40 px-3 py-2 text-sm font-bold outline-none focus:border-green-300" />
              <label className="mb-1 block text-[9px] tracking-widest text-white/45">{copy.room}</label><input value={roomId} readOnly={onlineAction === "host"} onChange={(event) => setRoomId(event.target.value.replace(/[^a-z0-9]/gi, "").toUpperCase().slice(0, 5))} placeholder="A7K2Q" className="w-full border border-white/20 bg-black/40 px-3 py-3 text-center text-xl font-black tracking-[0.4em] text-green-300 outline-none focus:border-green-300" />
              <p className="mt-2 text-[9px] leading-relaxed text-white/35">{copy.network}</p>
            </section>}

            <Section title={copy.enemies}><div className="grid grid-cols-3 gap-2"><Choice active={enemyMode === "ducks"} onClick={() => setEnemyMode("ducks")} title={ru ? "УТКИ" : "DUCKS"} desc={ru ? "Герой-утка" : "Duck hero"} color="cyan" /><Choice active={enemyMode === "foxes"} onClick={() => setEnemyMode("foxes")} title={ru ? "ЛИСЫ" : "FOXES"} desc={ru ? "Герой-лис" : "Fox hero"} color="orange" /><Choice active={enemyMode === "mixed"} onClick={() => setEnemyMode("mixed")} title={ru ? "МИКС" : "MIXED"} desc={ru ? "Обе фракции" : "Both factions"} color="yellow" /></div></Section>
          </div>

          <div className="space-y-4">
            <Section title={copy.difficulty}><div className="grid grid-cols-3 gap-2">{(["easy", "normal", "hard"] as const).map((item) => <Choice key={item} active={difficulty === item} onClick={() => setDifficulty(item)} title={ru ? { easy: "ЛЕГКО", normal: "НОРМА", hard: "ХАРД" }[item] : item.toUpperCase()} desc={ru ? { easy: "Слабее враги", normal: "Баланс", hard: "Без пощады" }[item] : { easy: "Weaker enemies", normal: "Balanced", hard: "No mercy" }[item]} color={item === "easy" ? "green" : item === "hard" ? "red" : "yellow"} />)}</div></Section>
            <Section title={copy.map}><div className="grid grid-cols-2 gap-2">{([
              ["random", ru ? "СЛУЧАЙНО" : "RANDOM", ru ? "Любая арена" : "Any arena"], ["wilds", ru ? "ДЕРЕВНЯ" : "VILLAGE", ru ? "Дома и мельница" : "Homes and windmill"], ["rooftops", ru ? "МЕГАПОЛИС" : "MEGACITY", ru ? "Неон и крыши" : "Neon rooftops"], ["foundry", ru ? "ЗАВОД" : "FOUNDRY", ru ? "Лава и механизмы" : "Lava and machinery"], ["caverns", ru ? "ОСТРОВА" : "SKY ISLES", ru ? "Парящие земли" : "Floating islands"],
            ] as const).map(([id, title, desc]) => <Choice key={id} active={map === id} onClick={() => setMap(id)} title={title} desc={desc} color="purple" />)}</div></Section>
            <div className="border-y border-orange-300/20 py-3 text-center font-mono text-[9px] tracking-widest text-orange-200/75">{copy.loot}</div>
            <button onClick={start} className="w-full border-4 border-yellow-200 bg-yellow-400 px-5 py-4 font-mono text-lg font-black tracking-widest text-black shadow-[0_6px_0_#000] transition hover:bg-yellow-300 active:translate-y-1 active:shadow-[0_2px_0_#000]">{copy.start}</button>
          </div>
        </div>
      </div>
    </main>
  );
}

const tab = "border border-white/15 bg-black/30 px-3 py-2 text-xs font-bold text-white/45";
const activeTab = "border border-green-300 bg-green-300/15 px-3 py-2 text-xs font-bold text-green-300";
function Section({ title, children }: { title: string; children: React.ReactNode }) { return <section><div className="mb-2 font-mono text-[10px] font-bold tracking-[0.22em] text-white/45">{title}</div>{children}</section> }
function Choice({ active, onClick, title, desc, color }: { active: boolean; onClick: () => void; title: string; desc: string; color: "cyan" | "green" | "orange" | "yellow" | "red" | "purple" }) {
  const colors = { cyan: "border-cyan-300 text-cyan-200", green: "border-green-300 text-green-200", orange: "border-orange-300 text-orange-200", yellow: "border-yellow-300 text-yellow-200", red: "border-red-400 text-red-300", purple: "border-purple-300 text-purple-200" };
  return <button onClick={onClick} className={`min-h-16 border px-2 py-2 text-left font-mono transition ${active ? `${colors[color]} bg-white/10` : "border-white/10 bg-black/25 text-white/40 hover:border-white/30"}`}><div className="text-xs font-black tracking-wider sm:text-sm">{title}</div><div className="mt-1 text-[8px] leading-tight opacity-60 sm:text-[9px]">{desc}</div></button>;
}
function FoxMark({ tick }: { tick: number }) { const bob = Math.sin(tick * 0.35) * 2; return <svg viewBox="0 0 34 34" className="h-11 w-11 sm:h-14 sm:w-14" style={{ transform: `translateY(${bob}px)`, imageRendering: "pixelated" }}><path fill="#fb923c" d="M5 5h7l5 5 5-5h7l-2 12v10H7V17z"/><path fill="#c2410c" d="M5 5l7 6H7zM29 5l-7 6h5z"/><path fill="#fff7ed" d="M10 18h14v8H10z"/><path fill="#111827" d="M11 14h4v4h-4zm10 0h4v4h-4zm-6 8h5v4h-5z"/></svg> }