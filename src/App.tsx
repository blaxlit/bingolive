import { useCallback, useEffect, useState } from 'react';
import { LandingView } from './components/LandingView';
import { HostView } from './components/HostView';
import { PlayerView } from './components/PlayerView';
import {
  getSocket,
  loadHostSession,
  loadPlayerIdentity,
  saveHostSession,
  savePlayerIdentity,
} from './lib/socket';
import type {
  BingoBall,
  HostSession,
  PlayerSession,
  RoomState,
  WinPattern,
  WinnerRecord,
} from './types';

type ViewMode = 'landing' | 'host' | 'player';

export function App() {
  const [dark, setDark] = useState<boolean>(() => {
    const saved = localStorage.getItem('bingolive:theme');
    if (saved) return saved === 'dark';
    return false;
  });
  const [soundOn, setSoundOn] = useState<boolean>(() => {
    const saved = localStorage.getItem('bingolive:sound');
    return saved ? saved === 'on' : true;
  });

  const [view, setView] = useState<ViewMode>('landing');
  const [connected, setConnected] = useState(false);
  const [room, setRoom] = useState<RoomState | null>(null);
  const [hostSession, setHostSession] = useState<HostSession | null>(null);
  const [playerSession, setPlayerSession] = useState<PlayerSession | null>(null);
  const [latestWinner, setLatestWinner] = useState<WinnerRecord | null>(null);

  const [initialPin] = useState<string>(() => {
    const params = new URLSearchParams(window.location.search);
    return (params.get('pin') ?? '').replace(/\D/g, '').slice(0, 6);
  });

  const [savedBanner, setSavedBanner] = useState<
    { type: 'host'; pin: string } | { type: 'player'; pin: string; name: string } | null
  >(() => {
    const h = loadHostSession();
    if (h) return { type: 'host', pin: h.pin };
    const p = loadPlayerIdentity();
    if (p) return { type: 'player', pin: p.pin, name: p.name };
    return null;
  });

  useEffect(() => {
    document.documentElement.classList.toggle('dark', dark);
    localStorage.setItem('bingolive:theme', dark ? 'dark' : 'light');
  }, [dark]);

  useEffect(() => {
    localStorage.setItem('bingolive:sound', soundOn ? 'on' : 'off');
  }, [soundOn]);

  // Socket lifecycle & real-time event listeners
  useEffect(() => {
    const socket = getSocket();

    const onConnect = () => {
      setConnected(true);
      // Auto-rejoin if already inside an active view after a brief network drop
      if (view === 'host' && hostSession) {
        socket.emit(
          'host:rejoin',
          { pin: hostSession.pin, hostToken: hostSession.hostToken },
          (res: { ok: boolean; state?: RoomState }) => {
            if (res.ok && res.state) setRoom(res.state);
          }
        );
      } else if (view === 'player' && playerSession) {
        socket.emit(
          'player:join',
          {
            pin: playerSession.pin,
            name: playerSession.name,
            playerId: playerSession.playerId,
          },
          (res: {
            ok: boolean;
            player?: { playerId: string; name: string; card: number[][]; marked: boolean[][] };
            state?: RoomState;
          }) => {
            if (res.ok && res.player && res.state) {
              setRoom(res.state);
              setPlayerSession({
                pin: res.state.pin,
                ...res.player,
              });
            }
          }
        );
      }
    };

    const onDisconnect = () => setConnected(false);
    const onRoomUpdated = (state: RoomState) => setRoom(state);
    const onNumberDrawn = ({ state }: { ball: BingoBall; state: RoomState }) => setRoom(state);
    const onWinner = ({ winner, state }: { winner: WinnerRecord; state: RoomState }) => {
      setRoom(state);
      setLatestWinner(winner);
    };
    const onNewCard = ({
      card,
      marked,
    }: {
      card: number[][];
      marked: boolean[][];
      round: number;
    }) => {
      setLatestWinner(null);
      setPlayerSession((prev) => (prev ? { ...prev, card, marked } : prev));
    };

    setConnected(socket.connected);
    socket.on('connect', onConnect);
    socket.on('disconnect', onDisconnect);
    socket.on('room:updated', onRoomUpdated);
    socket.on('game:numberDrawn', onNumberDrawn);
    socket.on('game:winner', onWinner);
    socket.on('player:newCard', onNewCard);

    return () => {
      socket.off('connect', onConnect);
      socket.off('disconnect', onDisconnect);
      socket.off('room:updated', onRoomUpdated);
      socket.off('game:numberDrawn', onNumberDrawn);
      socket.off('game:winner', onWinner);
      socket.off('player:newCard', onNewCard);
    };
  }, [view, hostSession, playerSession]);

  const handleCreateHostRoom = useCallback((): Promise<string | null> => {
    return new Promise((resolve) => {
      const socket = getSocket();
      socket.emit(
        'host:create',
        {},
        (res: { ok: boolean; pin?: string; hostToken?: string; state?: RoomState }) => {
          if (!res.ok || !res.pin || !res.hostToken || !res.state) {
            resolve('Could not create room. Please try again.');
            return;
          }
          const session = { pin: res.pin, hostToken: res.hostToken };
          saveHostSession(session);
          setHostSession(session);
          setRoom(res.state);
          setLatestWinner(null);
          setView('host');
          resolve(null);
        }
      );
    });
  }, []);

  const handleJoinRoom = useCallback((pin: string, name: string): Promise<string | null> => {
    return new Promise((resolve) => {
      const socket = getSocket();
      const saved = loadPlayerIdentity();
      const existingPlayerId = saved && saved.pin === pin ? saved.playerId : undefined;

      socket.emit(
        'player:join',
        { pin, name, playerId: existingPlayerId },
        (res: {
          ok: boolean;
          error?: string;
          player?: { playerId: string; name: string; card: number[][]; marked: boolean[][] };
          state?: RoomState;
        }) => {
          if (!res.ok || !res.player || !res.state) {
            resolve(res.error ?? 'Could not join room.');
            return;
          }
          savePlayerIdentity({
            pin: res.state.pin,
            playerId: res.player.playerId,
            name: res.player.name,
          });
          setPlayerSession({
            pin: res.state.pin,
            ...res.player,
          });
          setRoom(res.state);
          setLatestWinner(null);
          setView('player');
          resolve(null);
        }
      );
    });
  }, []);

  const handleResumeSession = useCallback(() => {
    const socket = getSocket();
    const savedHost = loadHostSession();
    if (savedHost) {
      socket.emit(
        'host:rejoin',
        savedHost,
        (res: { ok: boolean; state?: RoomState }) => {
          if (res.ok && res.state) {
            setHostSession(savedHost);
            setRoom(res.state);
            setView('host');
          } else {
            saveHostSession(null);
            setSavedBanner(null);
          }
        }
      );
      return;
    }

    const savedPlayer = loadPlayerIdentity();
    if (savedPlayer) {
      socket.emit(
        'player:join',
        savedPlayer,
        (res: {
          ok: boolean;
          player?: { playerId: string; name: string; card: number[][]; marked: boolean[][] };
          state?: RoomState;
        }) => {
          if (res.ok && res.player && res.state) {
            setPlayerSession({ pin: res.state.pin, ...res.player });
            setRoom(res.state);
            setView('player');
          } else {
            savePlayerIdentity(null);
            setSavedBanner(null);
          }
        }
      );
    }
  }, []);

  const handleClearSavedSession = useCallback(() => {
    saveHostSession(null);
    savePlayerIdentity(null);
    setSavedBanner(null);
  }, []);

  const handleSetPattern = useCallback(
    (pattern: WinPattern) => {
      if (!hostSession) return;
      getSocket().emit('host:setPattern', { ...hostSession, pattern });
    },
    [hostSession]
  );

  const handleStartGame = useCallback(() => {
    if (!hostSession) return;
    getSocket().emit('host:startGame', hostSession);
  }, [hostSession]);

  const handleDrawNumber = useCallback((): Promise<BingoBall | null> => {
    return new Promise((resolve) => {
      if (!hostSession) {
        resolve(null);
        return;
      }
      getSocket().emit(
        'host:drawNumber',
        hostSession,
        (res: { ok: boolean; ball?: BingoBall; state?: RoomState }) => {
          if (res.ok && res.ball) {
            if (res.state) setRoom(res.state);
            resolve(res.ball);
          } else {
            resolve(null);
          }
        }
      );
    });
  }, [hostSession]);

  const handleNewRound = useCallback(() => {
    if (!hostSession) return;
    setLatestWinner(null);
    getSocket().emit('host:newRound', hostSession);
  }, [hostSession]);

  const handleToggleCell = useCallback(
    (row: number, col: number) => {
      if (!playerSession) return;
      setPlayerSession((prev) => {
        if (!prev) return prev;
        const nextMarked = prev.marked.map((r, rIdx) =>
          r.map((val, cIdx) => (rIdx === row && cIdx === col ? !val : val))
        );
        return { ...prev, marked: nextMarked };
      });
      getSocket().emit('player:toggleCell', {
        pin: playerSession.pin,
        playerId: playerSession.playerId,
        row,
        col,
      });
    },
    [playerSession]
  );

  const handleClaimBingo = useCallback((): Promise<{ ok: boolean; error?: string }> => {
    return new Promise((resolve) => {
      if (!playerSession) {
        resolve({ ok: false, error: 'Not in a room.' });
        return;
      }
      getSocket().emit(
        'player:claimBingo',
        { pin: playerSession.pin, playerId: playerSession.playerId },
        (res: { ok: boolean; error?: string }) => {
          resolve(res);
        }
      );
    });
  }, [playerSession]);

  const handleExit = useCallback(() => {
    setView('landing');
    setRoom(null);
    setHostSession(null);
    setPlayerSession(null);
    setLatestWinner(null);
    saveHostSession(null);
    savePlayerIdentity(null);
    setSavedBanner(null);
  }, []);

  if (view === 'host' && room) {
    return (
      <HostView
        room={room}
        dark={dark}
        onToggleDark={() => setDark((d) => !d)}
        soundOn={soundOn}
        onToggleSound={() => setSoundOn((s) => !s)}
        onSetPattern={handleSetPattern}
        onStartGame={handleStartGame}
        onDrawNumber={handleDrawNumber}
        onNewRound={handleNewRound}
        onExit={handleExit}
        latestWinner={latestWinner}
        onDismissWinner={() => setLatestWinner(null)}
      />
    );
  }

  if (view === 'player' && room && playerSession) {
    return (
      <PlayerView
        room={room}
        player={playerSession}
        connected={connected}
        dark={dark}
        onToggleDark={() => setDark((d) => !d)}
        soundOn={soundOn}
        onToggleSound={() => setSoundOn((s) => !s)}
        onToggleCell={handleToggleCell}
        onClaimBingo={handleClaimBingo}
        onLeave={handleExit}
        latestWinner={latestWinner}
      />
    );
  }

  return (
    <LandingView
      initialPin={initialPin}
      dark={dark}
      onToggleDark={() => setDark((d) => !d)}
      onJoinRoom={handleJoinRoom}
      onCreateHostRoom={handleCreateHostRoom}
      savedSession={savedBanner}
      onResumeSession={handleResumeSession}
      onClearSavedSession={handleClearSavedSession}
    />
  );
}
export default App;
