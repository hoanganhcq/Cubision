declare const rig: {
  draw(context: CanvasRenderingContext2D, pose: object, options: {
    x: number;
    y: number;
    scale: number;
    coat: 'black';
    debug: boolean;
    view: [number, number, number, number];
  }): void;
};
export default rig;
