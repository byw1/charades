import { requireOptionalNativeModule, type NativeModule } from 'expo';

type Events = {
  onConnectionChange: (event: { connected: boolean }) => void;
};

declare class CharadesTvModule extends NativeModule<Events> {
  isConnected(): boolean;
  /** The whole board as JSON; see TvPayload in ./scoreboard. */
  update(json: string): void;
}

/**
 * The TV scoreboard's native side, in modules/charades-tv. Null where it is
 * not built in — Expo Go, Android, the web, tests — and then the app simply
 * mirrors to a TV the way any app does.
 */
export const CharadesTv = requireOptionalNativeModule<CharadesTvModule>('CharadesTv');
