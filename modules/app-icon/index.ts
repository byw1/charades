import { requireOptionalNativeModule } from 'expo';

/**
 * Switches the home screen icon. iOS only; see ios/AppIconModule.swift and
 * plugins/withAlternateAppIcons.js, which puts the icons in the build.
 */
type AppIconNative = {
  isSupported(): Promise<boolean>;
  current(): Promise<string | null>;
  set(name: string | null): Promise<void>;
};

// Optional, so Expo Go, Android and tests run without it and simply hide the
// icon picker.
const native = requireOptionalNativeModule<AppIconNative>('AppIcon');

export const appIconAvailable = native !== null;

export async function appIconSupported(): Promise<boolean> {
  if (!native) return false;
  try {
    return await native.isSupported();
  } catch {
    return false;
  }
}

/** The alternate icon in use, or null for the main one. */
export async function currentAppIcon(): Promise<string | null> {
  if (!native) return null;
  try {
    return (await native.current()) ?? null;
  } catch {
    return null;
  }
}

/** Null goes back to the main icon. Resolves false if it could not switch. */
export async function setAppIcon(name: string | null): Promise<boolean> {
  if (!native) return false;
  try {
    await native.set(name);
    return true;
  } catch {
    return false;
  }
}
