import { memo, useMemo } from 'react';
import Svg, { Path, Rect } from 'react-native-svg';
import { qrPath, type QrErrorCorrection } from './qrPath';

type Props = {
  value: string;
  size: number;
  ecl: QrErrorCorrection;
  color: string;
  backgroundColor: string;
};

/**
 * A QR code drawn as a single path.
 *
 * Replaces react-native-qrcode-svg, whose logo support pulled react-native-svg's
 * CSS parser (css-tree, css-select and friends) into the app for a feature
 * Charades never uses.
 */
export const QrCode = memo(function QrCode({ value, size, ecl, color, backgroundColor }: Props) {
  const { modules, d } = useMemo(() => qrPath(value, ecl), [value, ecl]);
  return (
    <Svg width={size} height={size} viewBox={`0 0 ${modules} ${modules}`}>
      <Rect x={0} y={0} width={modules} height={modules} fill={backgroundColor} />
      <Path d={d} fill={color} />
    </Svg>
  );
});
