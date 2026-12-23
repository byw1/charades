// Each weight is imported from its own entry point. The packages' front doors
// list every weight and italic, which bundled 21 font files for the 5 used.
import { BricolageGrotesque_800ExtraBold } from '@expo-google-fonts/bricolage-grotesque/800ExtraBold';
import { PlusJakartaSans_500Medium } from '@expo-google-fonts/plus-jakarta-sans/500Medium';
import { PlusJakartaSans_600SemiBold } from '@expo-google-fonts/plus-jakarta-sans/600SemiBold';
import { PlusJakartaSans_700Bold } from '@expo-google-fonts/plus-jakarta-sans/700Bold';
import { PlusJakartaSans_800ExtraBold } from '@expo-google-fonts/plus-jakarta-sans/800ExtraBold';
import { useFonts } from 'expo-font';

/**
 * Loads the app's two typefaces. Bundled with the app, so this reads from
 * disk — no network, in keeping with the app being fully offline.
 *
 * Returns true once the app can render. Font loading failures resolve rather
 * than reject: the system face is a worse look, not a reason to refuse to
 * start a party game.
 */
export function useAppFonts(): boolean {
  const [loaded, error] = useFonts({
    BricolageGrotesque_800ExtraBold,
    PlusJakartaSans_500Medium,
    PlusJakartaSans_600SemiBold,
    PlusJakartaSans_700Bold,
    PlusJakartaSans_800ExtraBold,
  });
  return loaded || error !== null;
}
