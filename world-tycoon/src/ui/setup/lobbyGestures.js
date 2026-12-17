export function horizontalDrag() {
  let start, lastX, horizontal;
  return {
    begin(event) {
      if (!event.isPrimary || event.button !== 0) return;
      start = event;
      lastX = event.clientX;
      horizontal = false;
    },
    move(event) {
      if (start?.pointerId !== event.pointerId) return 0;
      const dx = event.clientX - start.clientX;
      const dy = event.clientY - start.clientY;
      if (!horizontal) {
        if (Math.max(Math.abs(dx), Math.abs(dy)) < 8) return 0;
        if (Math.abs(dx) < Math.abs(dy) * 1.5) {
          start = undefined;
          return 0;
        }
        horizontal = true;
      }
      const delta = event.clientX - lastX;
      lastX = event.clientX;
      return delta;
    },
    end(event) {
      if (start?.pointerId !== event.pointerId) return 0;
      const distance = horizontal ? event.clientX - start.clientX : 0;
      start = undefined;
      return distance;
    }
  };
}

export function swipedTab(distance, current) {
  if (distance <= -48) return 'settings';
  if (distance >= 48) return 'players';
  return current;
}
