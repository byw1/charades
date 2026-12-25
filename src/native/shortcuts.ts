import { requireOptionalNativeModule, type NativeModule } from 'expo';
import { useEffect } from 'react';
import { AppState } from 'react-native';
import type { StartRequest } from '@/game/startRequest';

type Events = {
  onStartRequest: (event: { request: string }) => void;
};

declare class CharadesShortcutsModule extends NativeModule<Events> {
  takePendingStart(): string | null;
}

/**
 * Siri's side, in modules/charades-shortcuts. Null where it is not built in
 * (Expo Go, Android, the web, tests), and then there are simply no Siri
 * shortcuts.
 */
const CharadesShortcuts = requireOptionalNativeModule<CharadesShortcutsModule>('CharadesShortcuts');

function asRequest(value: string | null | undefined): StartRequest | null {
  return value === 'play' || value === 'daily' ? value : null;
}

/**
 * Calls `onRequest` when Siri asks to start a game: straight away if Siri
 * opened the app cold and the request was waiting, or when the phone comes
 * back to the app with one, or the moment one arrives while it is open.
 */
export function useShortcutRequests(onRequest: (request: StartRequest) => void): void {
  useEffect(() => {
    if (!CharadesShortcuts) return;
    const take = () => {
      const request = asRequest(CharadesShortcuts.takePendingStart());
      if (request) onRequest(request);
    };
    take();
    const event = CharadesShortcuts.addListener('onStartRequest', ({ request }) => {
      const valid = asRequest(request);
      if (valid) onRequest(valid);
    });
    const appState = AppState.addEventListener('change', (next) => {
      if (next === 'active') take();
    });
    return () => {
      event.remove();
      appState.remove();
    };
  }, [onRequest]);
}
