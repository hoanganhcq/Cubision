export const PUZZLE = '333';
export async function generateScramble(event: string): Promise<string> {
  const { randomScrambleForEvent } = await import('cubing/scramble');
  return (await randomScrambleForEvent(event)).toString();
}
export interface ScrambleView {
  current: string | null;
  status: 'loading' | 'error' | 'ready';
  canBack: boolean;
}

export class ScrambleQueue {
  private history: string[] = [];
  private cursor = -1;
  private request = 0;
  private buffer: Promise<string | null> | undefined;
  constructor(
    private publish: (view: ScrambleView) => void,
    private generate = generateScramble,
    private event = PUZZLE,
  ) {}
  private fetch() {
    return Promise.resolve()
      .then(() => this.generate(this.event))
      .catch(() => null);
  }
  private show() {
    const current = this.history[this.cursor];
    if (!current) throw Error('Invalid scramble cursor');
    this.publish({ current, status: 'ready', canBack: this.cursor > 0 });
  }
  previous() {
    if (this.cursor <= 0) return;
    this.request++;
    this.cursor = Math.min(this.cursor - 1, this.history.length - 1);
    this.show();
  }
  // A completed solve consumes a new scramble even after browsing history.
  advanceAfterSolve() {
    this.cursor = this.history.length - 1;
    return this.next();
  }
  async next() {
    const token = ++this.request;
    if (this.cursor + 1 < this.history.length) {
      this.cursor++;
      this.show();
      return;
    }
    this.cursor = this.history.length;
    this.publish({
      current: null,
      status: 'loading',
      canBack: this.cursor > 0,
    });
    const pending = this.buffer ?? this.fetch();
    this.buffer = undefined;
    const value = await pending;
    if (token !== this.request) return;
    if (!value) {
      this.publish({
        current: null,
        status: 'error',
        canBack: this.cursor > 0,
      });
      return;
    }
    this.history.push(value);
    this.show();
    this.buffer = this.fetch();
  }
  destroy() {
    this.request++;
    this.buffer = undefined;
  }
}
