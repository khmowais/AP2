import type { ReactNode } from 'react';
import Svg, { Circle, Path, Rect } from 'react-native-svg';

import { useTheme } from '@/hooks/use-theme';

export type IconName =
  | 'add'
  | 'alert-circle-outline'
  | 'arrow-forward'
  | 'arrow-up'
  | 'call-outline'
  | 'chatbubble-outline'
  | 'checkmark'
  | 'chevron-back'
  | 'copy-outline'
  | 'database'
  | 'database-outline'
  | 'cloud-done-outline'
  | 'document-outline'
  | 'download-outline'
  | 'key-outline'
  | 'link-outline'
  | 'trash-outline'
  | 'upload-outline'
  | 'close'
  | 'close-circle'
  | 'cloud-offline-outline'
  | 'information-circle'
  | 'information-circle-outline'
  | 'locate'
  | 'locate-outline'
  | 'layers-outline'
  | 'location-outline'
  | 'map'
  | 'map-outline'
  | 'mountain-outline'
  | 'grid-outline'
  | 'navigate-outline'
  | 'open-outline'
  | 'options-outline'
  | 'people'
  | 'people-outline'
  | 'person-outline'
  | 'radio'
  | 'radio-outline'
  | 'refresh-outline'
  | 'remove'
  | 'scan-outline'
  | 'search'
  | 'search-outline'
  | 'sync-outline'
  | 'time-outline';

type IconProps = {
  name: IconName;
  size?: number;
  color?: string;
};

/**
 * Small hand-built line-icon set.
 *
 * Using SVG paths instead of an icon font keeps the bundle small and avoids a
 * font download/flash on first launch, which matters on low-end phones.
 */
export function Icon({ name, size = 20, color }: IconProps) {
  const theme = useTheme();
  const stroke = color ?? theme.text;

  const common = {
    stroke,
    strokeWidth: 1.7,
    strokeLinecap: 'round' as const,
    strokeLinejoin: 'round' as const,
    fill: 'none',
  };

  return (
    <Svg width={size} height={size} viewBox="0 0 24 24">
      {renderIcon(name, common, stroke)}
    </Svg>
  );
}

type StrokeProps = {
  stroke: string;
  strokeWidth: number;
  strokeLinecap: 'round';
  strokeLinejoin: 'round';
  fill: string;
};

function renderIcon(name: IconName, common: StrokeProps, stroke: string): ReactNode {
  switch (name) {
    case 'mountain-outline':
      return (
        <>
          <Path d="m3 19 6.5-11 4 6 2.5-3.5L21 19z" {...common} />
          <Path d="m7.5 12 2-3 2 3" {...common} />
        </>
      );
    case 'grid-outline':
      return (
        <>
          <Rect x={4} y={4} width={16} height={16} rx={1} {...common} />
          <Path d="M4 9.3h16M4 14.7h16M9.3 4v16M14.7 4v16" {...common} />
        </>
      );
    case 'layers-outline':
      return (
        <>
          <Path d="m12 3 9 5-9 5-9-5z" {...common} />
          <Path d="m3 12.5 9 5 9-5" {...common} />
          <Path d="m3 16.8 9 5 9-5" {...common} />
        </>
      );
    case 'map':
    case 'map-outline':
      return (
        <>
          <Path d="M3 6.5 9 4l6 2.5L21 4v14l-6 2.5L9 18l-6 2.5z" {...common} />
          <Path d="M9 4v14M15 6.5v14" {...common} />
        </>
      );
    case 'people':
    case 'people-outline':
      return (
        <>
          <Circle cx={9} cy={8} r={3.2} {...common} />
          <Path d="M3.5 19c.6-3.2 2.7-5 5.5-5s4.9 1.8 5.5 5" {...common} />
          <Circle cx={17} cy={9.2} r={2.2} {...common} />
          <Path d="M16.5 14.3c2.2.2 3.6 1.8 4.1 4.2" {...common} />
        </>
      );
    case 'person-outline':
      return (
        <>
          <Circle cx={12} cy={8} r={4} {...common} />
          <Path d="M4.5 21c.8-4.4 3.7-6.5 7.5-6.5s6.7 2.1 7.5 6.5" {...common} />
        </>
      );
    case 'radio':
    case 'radio-outline':
      return (
        <>
          <Rect x={3} y={8} width={18} height={11} rx={1.5} {...common} />
          <Path d="M8 8 11 3" {...common} />
          <Circle cx={15.5} cy={13.5} r={2.4} {...common} />
          <Path d="M6.5 11.8h4M6.5 14.8h3" {...common} />
          <Circle cx={15.5} cy={13.5} r={0.7} fill={stroke} stroke="none" />
        </>
      );
    case 'information-circle':
    case 'information-circle-outline':
      return (
        <>
          <Circle cx={12} cy={12} r={9} {...common} />
          <Path d="M12 10.5v6" {...common} />
          <Circle cx={12} cy={7.5} r={0.9} fill={stroke} stroke="none" />
        </>
      );
    case 'search':
    case 'search-outline':
      return (
        <>
          <Circle cx={10.5} cy={10.5} r={6.5} {...common} />
          <Path d="m15.4 15.4 5.1 5.1" {...common} />
        </>
      );
    case 'close':
      return <Path d="M5 5 19 19M19 5 5 19" {...common} />;
    case 'close-circle':
      return (
        <>
          <Circle cx={12} cy={12} r={9} {...common} />
          <Path d="m8.8 8.8 6.4 6.4M15.2 8.8l-6.4 6.4" {...common} />
        </>
      );
    case 'chevron-back':
      return <Path d="M15 4 7 12l8 8" {...common} />;
    case 'locate':
    case 'locate-outline':
      return (
        <>
          <Circle cx={12} cy={12} r={6} {...common} />
          <Circle cx={12} cy={12} r={1.5} fill={stroke} stroke="none" />
          <Path d="M12 2v3M12 19v3M2 12h3M19 12h3" {...common} />
        </>
      );
    case 'location-outline':
      return (
        <>
          <Path d="M12 21s7-5.6 7-11a7 7 0 1 0-14 0c0 5.4 7 11 7 11z" {...common} />
          <Circle cx={12} cy={10} r={2.5} {...common} />
        </>
      );
    case 'navigate-outline':
      return (
        <>
          <Path d="M21 3 3 10.5l7 2.5 2.5 7z" {...common} />
          <Path d="M21 3 10 13" {...common} />
        </>
      );
    case 'call-outline':
      return (
        <>
          <Path
            d="M6.4 3.8 9 6.4l-1.8 2.3c1.2 2.4 3.2 4.4 5.6 5.6l2.3-1.8 2.6 2.6-1.6 2.2c-.6.8-1.6 1.2-2.6 1.1C8.6 18.4 4.4 14.2 3.4 8.2c-.2-1 .3-2 1.1-2.6z"
            {...common}
          />
        </>
      );
    case 'chatbubble-outline':
      return (
        <>
          <Path d="M4 5.5h16v11H9l-5 4z" {...common} />
          <Path d="M8 9.5h8M8 12.5h5" {...common} />
        </>
      );
    case 'copy-outline':
      return (
        <>
          <Rect x={8} y={8} width={11} height={11} rx={1.5} {...common} />
          <Path d="M16 8V5.5A1.5 1.5 0 0 0 14.5 4h-10A1.5 1.5 0 0 0 3 5.5v10A1.5 1.5 0 0 0 4.5 17H8" {...common} />
        </>
      );
    case 'checkmark':
      return <Path d="m4 12 5 5L20 6" {...common} />;
    case 'options-outline':
      return (
        <>
          <Path d="M4 7h16M4 12h16M4 17h16" {...common} />
          <Circle cx={9} cy={7} r={2} fill={stroke} stroke="none" />
          <Circle cx={15} cy={12} r={2} fill={stroke} stroke="none" />
          <Circle cx={7} cy={17} r={2} fill={stroke} stroke="none" />
        </>
      );
    case 'database':
    case 'database-outline':
      return (
        <>
          <Path d="M4 6c0-1.7 3.6-3 8-3s8 1.3 8 3-3.6 3-8 3-8-1.3-8-3z" {...common} />
          <Path d="M4 6v6c0 1.7 3.6 3 8 3s8-1.3 8-3V6" {...common} />
          <Path d="M4 12v6c0 1.7 3.6 3 8 3s8-1.3 8-3v-6" {...common} />
        </>
      );
    case 'cloud-done-outline':
      return (
        <>
          <Path d="M7 17a4 4 0 0 1-.4-8 5.5 5.5 0 0 1 10.6-1.1A3.6 3.6 0 0 1 19 14.6" {...common} />
          <Path d="m9 15 2.5 2.5L17 12" {...common} />
        </>
      );
    case 'document-outline':
      return (
        <>
          <Path d="M6 3h8l4 4v14H6z" {...common} />
          <Path d="M14 3v4h4M9 12h6M9 16h6" {...common} />
        </>
      );
    case 'upload-outline':
      return (
        <>
          <Path d="M12 16V4M7 9l5-5 5 5" {...common} />
          <Path d="M4 16v3a1 1 0 0 0 1 1h14a1 1 0 0 0 1-1v-3" {...common} />
        </>
      );
    case 'download-outline':
      return (
        <>
          <Path d="M12 4v12M7 11l5 5 5-5" {...common} />
          <Path d="M4 16v3a1 1 0 0 0 1 1h14a1 1 0 0 0 1-1v-3" {...common} />
        </>
      );
    case 'key-outline':
      return (
        <>
          <Circle cx={8} cy={8} r={4} {...common} />
          <Path d="m11 11 8 8M16 16l2-2M18 18l2-2" {...common} />
        </>
      );
    case 'link-outline':
      return (
        <>
          <Path d="M10 14a4 4 0 0 0 5.7 0l3-3a4 4 0 0 0-5.7-5.7L11.5 6.8" {...common} />
          <Path d="M14 10a4 4 0 0 0-5.7 0l-3 3a4 4 0 0 0 5.7 5.7l1.5-1.5" {...common} />
        </>
      );
    case 'trash-outline':
      return (
        <>
          <Path d="M4 7h16M9 7V4h6v3M6 7l1 13h10l1-13" {...common} />
          <Path d="M10 11v5M14 11v5" {...common} />
        </>
      );
    case 'alert-circle-outline':
      return (
        <>
          <Path d="M12 3 2.5 20h19z" {...common} />
          <Path d="M12 9v5" {...common} />
          <Circle cx={12} cy={17.4} r={0.9} fill={stroke} stroke="none" />
        </>
      );
    case 'cloud-offline-outline':
      return (
        <>
          <Path d="M6.5 18a4 4 0 0 1-.5-8 5.5 5.5 0 0 1 10.6-1.2A3.5 3.5 0 0 1 19 15.5" {...common} />
          <Path d="M3 3 21 21" {...common} />
        </>
      );
    case 'arrow-up':
      return <Path d="M12 20V4M6 10l6-6 6 6" {...common} />;
    case 'arrow-forward':
      return <Path d="M4 12h16M14 6l6 6-6 6" {...common} />;
    case 'refresh-outline':
      return (
        <>
          <Path d="M20 12a8 8 0 1 1-2.3-5.6" {...common} />
          <Path d="M20 4v5h-5" {...common} />
        </>
      );
    case 'sync-outline':
      return (
        <>
          <Path d="M4 12a8 8 0 0 1 14-5M20 12a8 8 0 0 1-14 5" {...common} />
          <Path d="M18 3v4h-4M6 21v-4h4" {...common} />
        </>
      );
    case 'time-outline':
      return (
        <>
          <Circle cx={12} cy={12} r={9} {...common} />
          <Path d="M12 7v5l4 2" {...common} />
        </>
      );
    case 'open-outline':
      return (
        <>
          <Path d="M14 4h6v6M20 4l-9 9" {...common} />
          <Path d="M19 14v5a1 1 0 0 1-1 1H5a1 1 0 0 1-1-1V6a1 1 0 0 1 1-1h5" {...common} />
        </>
      );
    case 'add':
      return <Path d="M12 4v16M4 12h16" {...common} />;
    case 'remove':
      return <Path d="M4 12h16" {...common} />;
    case 'scan-outline':
      return (
        <>
          <Path d="M4 9V4h5M20 9V4h-5M4 15v5h5M20 15v5h-5" {...common} />
          <Circle cx={12} cy={12} r={3} {...common} />
        </>
      );
    default:
      return null;
  }
}
