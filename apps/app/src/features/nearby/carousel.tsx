import type { Person } from '@miradas/api-client';
import { useEffect, useRef, useState } from 'react';
import { View } from 'react-native';
import Animated, {
  interpolate,
  type SharedValue,
  useAnimatedRef,
  useAnimatedScrollHandler,
  useAnimatedStyle,
  useReducedMotion,
  useSharedValue,
} from 'react-native-reanimated';
import { type From, PersonCard } from './person-card';

type Props = { people: Person[]; index: number; onIndex: (index: number) => void; from: From };

/**
 * The card of the centre in front and those at its sides tilted and a little blurred (docs/diseno.md). It can be
 * dragged, but never has to be: the screen has buttons. With reduced motion there is only the card, still.
 */
export function Carousel(props: Props) {
  const person = props.people[props.index];
  if (useReducedMotion())
    return person ? <PersonCard key={person.id} person={person} near from={props.from} /> : null;
  return <Moving {...props} />;
}

function Moving({ people, index, onIndex, from }: Props) {
  const list = useAnimatedRef<Animated.ScrollView>();
  const position = useSharedValue(index);
  const [width, setWidth] = useState(0);
  const dragging = useRef(false);
  const shown = useRef<string>(undefined);
  const id = people[index]?.id;

  const onScroll = useAnimatedScrollHandler(
    (event) => {
      if (width > 0) position.value = event.contentOffset.x / width;
    },
    [width],
  );

  // biome-ignore lint/correctness/useExhaustiveDependencies: `list` is a ref.
  useEffect(() => {
    if (width === 0) return;
    // The same person in another place, because the list changed around them, must not be seen moving.
    list.current?.scrollTo({ x: index * width, animated: shown.current !== id });
    shown.current = id;
  }, [index, id, width]);

  return (
    <Animated.ScrollView
      ref={list}
      horizontal
      pagingEnabled
      showsHorizontalScrollIndicator={false}
      scrollEventThrottle={16}
      onScroll={onScroll}
      onLayout={(event) => setWidth(event.nativeEvent.layout.width)}
      onScrollBeginDrag={() => {
        dragging.current = true;
      }}
      onMomentumScrollEnd={(event) => {
        // Only what a finger moved: the buttons already know where they are going.
        if (!dragging.current || width === 0) return;
        dragging.current = false;
        const landed = Math.round(event.nativeEvent.contentOffset.x / width);
        onIndex(Math.min(Math.max(landed, 0), people.length - 1));
      }}
    >
      {people.map((person, place) => (
        <Tilted
          key={person.id}
          place={place}
          position={position}
          width={width}
          current={place === index}
        >
          <PersonCard person={person} near={Math.abs(place - index) <= 1} from={from} />
        </Tilted>
      ))}
    </Animated.ScrollView>
  );
}

function Tilted({
  place,
  position,
  width,
  current,
  children,
}: {
  place: number;
  position: SharedValue<number>;
  width: number;
  current: boolean;
  children: React.ReactNode;
}) {
  const style = useAnimatedStyle(() => {
    const away = Math.min(Math.max(place - position.value, -1), 1);
    return {
      opacity: interpolate(Math.abs(away), [0, 1], [1, 0.6]),
      transform: [
        { perspective: 800 },
        // Pulled towards the centre, so that its edge is seen.
        { translateX: -away * width * 0.14 },
        { rotateY: `${-away * 35}deg` },
        { scale: interpolate(Math.abs(away), [0, 1], [1, 0.85]) },
      ],
    };
  });
  return (
    <Animated.View
      // A screen reader finds only the one in front.
      accessibilityElementsHidden={!current}
      importantForAccessibility={current ? 'auto' : 'no-hide-descendants'}
      style={[{ width, zIndex: current ? 1 : 0 }, style]}
    >
      <View style={{ filter: current ? [] : [{ blur: 3 }] }}>{children}</View>
    </Animated.View>
  );
}
