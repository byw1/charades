import { useEffect, useRef, useState } from 'react';
import { useSessionStore } from '@/hooks/useSessionStore';
import { CharadesTv } from './native';
import { buildTvPayload } from './scoreboard';

/** Whether the scoreboard is on a TV right now. */
export function useTvConnected(): boolean {
  const [connected, setConnected] = useState(() => CharadesTv?.isConnected() ?? false);

  useEffect(() => {
    if (!CharadesTv) return;
    const subscription = CharadesTv.addListener('onConnectionChange', (event) => setConnected(event.connected));
    return () => subscription.remove();
  }, []);

  return connected;
}

/** How often the clock on the TV moves while a round runs. */
const CLOCK_MS = 250;

/**
 * Keeps the TV in step with the game. Mounted once, at the root, so no game
 * screen has to know a TV exists. Does nothing until a TV is connected.
 */
export function TvScoreboard(): null {
  const connected = useTvConnected();
  const session = useSessionStore((s) => s.session);
  const roundState = useSessionStore((s) => s.roundState);
  const poolExhausted = useSessionStore((s) => s.poolExhausted);

  const [now, setNow] = useState(() => Date.now());
  const sent = useRef<string | null>(null);
  const running = roundState.phase === 'running';

  // A ticking clock only while a round is running and someone can see it.
  useEffect(() => {
    if (!connected || !running) return;
    const timer = setInterval(() => setNow(Date.now()), CLOCK_MS);
    return () => clearInterval(timer);
  }, [connected, running]);

  // A new TV starts blank, so send the board again.
  useEffect(() => {
    if (connected) sent.current = null;
  }, [connected]);

  useEffect(() => {
    if (!CharadesTv || !connected) return;
    const json = JSON.stringify(
      buildTvPayload({ session, roundState, poolExhausted, now: running ? now : Date.now() }),
    );
    if (json === sent.current) return;
    sent.current = json;
    CharadesTv.update(json);
  }, [connected, session, roundState, poolExhausted, now, running]);

  return null;
}
