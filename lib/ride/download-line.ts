/** So many losses one after another are no accident: the service refuses, or there is no network. */
const LOSSES_IN_A_ROW = 5;
/** Then it is left in peace, each time for longer, and asked by a few before all others go on. */
const FIRST_REST_MS = 1000;
const LONGEST_REST_MS = 15_000;
const SCOUTS = 3;

interface InLine {
  key: string;
  isUrgent: boolean;
  start: (isUrgent: boolean) => void;
  giveUp: () => void;
}

/**
 * The line in front of one service. Free map services block visitors who ask for
 * too much at once, so what is only fetched for later leaves most places empty.
 */
export class DownloadLine {
  private readonly waiting: InLine[] = [];
  private running = 0;
  private runningForLater = 0;
  private lossesInARow = 0;
  private restMs = FIRST_REST_MS;
  private restUntil = 0;
  private alarm: ReturnType<typeof setTimeout> | null = null;
  private isClosed = false;

  /** @param forLater how many of those at once may be for later */
  constructor(private readonly atOnce: number, private readonly forLater: number) {}

  /**
   * Asks when it is the turn of this key.
   * @param ask never rejects; null = the service gave no answer
   * @returns null without having asked, too, when the service has been silent for a while
   */
  run<T>(key: string, isUrgent: boolean, ask: () => Promise<T | null>): Promise<T | null> {
    if (this.isClosed || (this.isSilent && this.waiting.length >= SCOUTS)) return Promise.resolve(null);
    return new Promise(resolve => {
      const start = async (isUrgentByNow: boolean) => {
        this.running++;
        if (!isUrgentByNow) this.runningForLater++;
        const answer = await ask();
        this.running--;
        if (!isUrgentByNow) this.runningForLater--;
        this.learnFrom(answer !== null);
        resolve(answer);
        this.goOn();
      };
      this.lineUp({ key, isUrgent, start: isUrgentByNow => void start(isUrgentByNow), giveUp: () => resolve(null) });
      this.goOn();
    });
  }

  /** The service does not answer just now. */
  get isInTrouble(): boolean {
    return this.lossesInARow >= LOSSES_IN_A_ROW;
  }

  /** It did not answer after a rest, either. Nobody should wait for it: there are wider photos, or the globe. */
  private get isSilent(): boolean {
    return this.lossesInARow > LOSSES_IN_A_ROW;
  }

  /** For one in line that is suddenly seen soon. */
  hurry(key: string): void {
    const place = this.waiting.findIndex(one => one.key === key && !one.isUrgent);
    if (place < 0) return;
    const [one] = this.waiting.splice(place, 1);
    this.lineUp({ ...one, isUrgent: true });
    this.goOn();
  }

  close(): void {
    this.isClosed = true;
    if (this.alarm !== null) clearTimeout(this.alarm);
    this.sendHome();
  }

  /** Behind the last one that is as urgent. */
  private lineUp(one: InLine): void {
    const firstLater = one.isUrgent ? this.waiting.findIndex(({ isUrgent }) => !isUrgent) : -1;
    this.waiting.splice(firstLater < 0 ? this.waiting.length : firstLater, 0, one);
  }

  private goOn(): void {
    if (this.isClosed || this.alarm !== null) return;
    const rest = this.restUntil - performance.now();
    if (rest > 0) {
      this.alarm = setTimeout(() => { this.alarm = null; this.goOn(); }, rest);
      return;
    }
    const places = this.isInTrouble ? SCOUTS : this.atOnce;
    while (this.waiting.length > 0 && this.running < places && (this.waiting[0].isUrgent || this.runningForLater < this.forLater)) {
      const next = this.waiting.shift()!;
      next.start(next.isUrgent);
    }
  }

  private learnFrom(isGood: boolean): void {
    if (isGood) {
      this.lossesInARow = 0;
      this.restMs = FIRST_REST_MS;
      return;
    }
    if (performance.now() < this.restUntil) return; // was asked before the rest began
    this.lossesInARow++;
    if (!this.isInTrouble) return;
    if (this.isSilent) this.sendHome();
    this.restUntil = performance.now() + this.restMs;
    this.restMs = Math.min(LONGEST_REST_MS, this.restMs * 2);
  }

  private sendHome(): void {
    for (const { giveUp } of this.waiting.splice(0)) giveUp();
  }
}
