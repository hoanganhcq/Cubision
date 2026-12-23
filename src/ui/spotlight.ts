/** Tracks pointer coordinates on a container as CSS variables for subtle hover spotlight effects. */
export function spotlight(node: HTMLElement) {
  const move = (e: PointerEvent) => {
    if (e.pointerType !== 'mouse') return;
    const rect = node.getBoundingClientRect();
    node.style.setProperty('--spot-x', e.clientX - rect.left + 'px');
    node.style.setProperty('--spot-y', e.clientY - rect.top + 'px');
    node.dataset.spot = 'on';
  };
  const leave = () => {
    delete node.dataset.spot;
  };
  node.addEventListener('pointermove', move);
  node.addEventListener('pointerleave', leave);
  return () => {
    node.removeEventListener('pointermove', move);
    node.removeEventListener('pointerleave', leave);
  };
}
