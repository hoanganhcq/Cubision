export interface Frame {
  pose: object;
  x: number;
  y: number;
  scale: number;
  state: string;
}

interface Controller {
  update(dt: number, time: number): Frame;
  pointerMove(x: number, y: number, time: number): void;
  pointerLeave(): void;
  press(side: 'left' | 'right' | 'both', x: number, y: number, time: number): void;
  grab(options: { height: number; dy: number }): boolean;
  drop(): void;
  scroll(dx: number, dy: number, time: number): void;
  setBounds(width: number, height: number): void;
  setScale(scale: number): void;
  setReducedMotion(reduced: boolean): void;
}

declare const controller: {
  create(options: { x: number; y: number; scale: number; reducedMotion: boolean }): Controller;
};
export default controller;
