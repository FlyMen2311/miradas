import type { ReactNode } from 'react';
import { Pressable, type PressableProps } from 'react-native';
import Animated, {
  useAnimatedStyle,
  useReducedMotion,
  useSharedValue,
  withSpring,
} from 'react-native-reanimated';

/** Something to press that sinks under the finger and bounces back (docs/diseno.md). Still with reduced motion. */
export function Springy({
  outer,
  className,
  children,
  ...props
}: Omit<PressableProps, 'children' | 'onPressIn' | 'onPressOut'> & {
  /** Classes of the box around it, which is what takes its place in the layout. */
  outer?: string;
  className?: string;
  children: ReactNode;
}) {
  const still = useReducedMotion();
  const pressed = useSharedValue(0);
  const style = useAnimatedStyle(() => ({ transform: [{ scale: 1 - pressed.value * 0.05 }] }));
  const to = (value: number) => {
    if (!still) pressed.value = withSpring(value, { damping: 12, stiffness: 320 });
  };
  return (
    <Animated.View {...(outer ? { className: outer } : {})} style={style}>
      <Pressable
        accessibilityRole="button"
        className={`active:opacity-80 ${props.disabled ? 'opacity-50' : ''} ${className ?? ''}`}
        onPressIn={() => to(1)}
        onPressOut={() => to(0)}
        {...props}
      >
        {children}
      </Pressable>
    </Animated.View>
  );
}
