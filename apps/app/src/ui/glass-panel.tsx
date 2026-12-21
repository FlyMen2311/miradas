import { BlurTargetView, BlurView } from 'expo-blur';
import {
  type ComponentRef,
  createContext,
  type ReactNode,
  type RefObject,
  useContext,
  useRef,
} from 'react';
import { Platform, StyleSheet, View, type ViewProps } from 'react-native';
import { useUniwind } from 'uniwind';
import { BlobBackground } from './blob-background';
import { glassStyle } from './glass-support';

type BlurTarget = RefObject<ComponentRef<typeof View> | null>;

const BlurTargetContext = createContext<BlurTarget | null>(null);

/**
 * A Brisa screen: the drifting blobs behind and the content on top. On Android the blur needs to know what it blurs,
 * so the background is wrapped in a BlurTargetView that the glass panels read from context.
 */
export function GlassScreen({ children }: { children: ReactNode }) {
  const target = useRef<ComponentRef<typeof View>>(null);
  return (
    <BlurTargetContext value={target}>
      <View className="flex-1 bg-background">
        <BlurTargetView ref={target} style={StyleSheet.absoluteFill}>
          <BlobBackground />
        </BlurTargetView>
        {children}
      </View>
    </BlurTargetContext>
  );
}

const style = glassStyle(Platform);

/** Translucent panel over the blobs; a solid colour where the system cannot blur cheaply (FR-010). */
export function GlassPanel({ children, className, ...props }: ViewProps & { className?: string }) {
  const target = useContext(BlurTargetContext);
  const { theme } = useUniwind();
  const frame = `rounded-panel border border-glass-border shadow-xl shadow-shadow ${className ?? ''}`;

  if (style === 'solid') {
    return (
      <View className={`bg-glass-solid ${frame}`} {...props}>
        {children}
      </View>
    );
  }
  // The shadow sits on the outer view; the blur is clipped to the rounded shape inside it, or iOS would clip the shadow.
  return (
    <View className={frame} {...props}>
      <View className="absolute inset-0 overflow-hidden rounded-panel">
        <BlurView
          style={StyleSheet.absoluteFill}
          intensity={40}
          tint={theme === 'dark' ? 'dark' : 'light'}
          blurMethod="dimezisBlurViewSdk31Plus"
          {...(target ? { blurTarget: target } : {})}
        />
        <View className="absolute inset-0 bg-glass" />
      </View>
      {children}
    </View>
  );
}
