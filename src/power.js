'use strict';
/* Keeps the program quiet when nobody uses it.

   awake   the window is on the screen
   hidden  the window is in the tray or minimised: the page draws nothing and looks at the clock once a minute
   asleep  hidden for a while and not in use: the page is closed and its memory is free. Reminders and alerts go on, because
           the main process holds the plan of the next days. The page comes back for a moment now and then to load news and
           make a new plan, and at once when the window is opened. */
const MIN = 6e4;
const TIMES = { ac: { sleep: 10 * MIN, visit: 60 * MIN, stay: 75000 }, battery: { sleep: 2 * MIN, visit: 180 * MIN, stay: 60000 } };
const LONGEST = 30000;             // the clock never sleeps longer than this, so that locking after a time without use stays exact enough

class Power {
  // o: visible(), busy() (a form, a timer, sound), battery(), close() and open() for the page, tell(state) for the page,
  //    due(): when the next thing has to happen (ms), run(): does what is due
  constructor(o) { Object.assign(this, { now: Date.now, set: setTimeout, clear: clearTimeout, ...o }); this.state = 'awake'; this.since = this.now(); this.timer = null; this.visiting = false; }
  get times() { return this.battery() ? TIMES.battery : TIMES.ac; }
  start() { this.beat(); }
  stop() { this.clear(this.timer); this.stopped = true; }
  to(state) { if (this.state === state) return; this.state = state; this.since = this.now(); }
  // called when the window is shown, hidden or minimised, and when the power source changes
  look() {
    const on = this.visible();
    if (on && this.state !== 'awake') { if (this.state === 'asleep') this.open(); this.visiting = false; this.to('awake'); } else if (!on && this.state === 'awake') this.to('hidden');
    this.tell(this.mood()); this.soon();
  }
  mood() { return { hidden: this.state !== 'awake', battery: this.battery() }; }
  beat() {
    if (this.stopped) return; const t = this.now(); this.clear(this.timer); this.run();
    if (this.state === 'hidden' && t - this.since >= (this.visiting ? this.times.stay : this.times.sleep)) { if (this.busy()) this.since = t - this.times.sleep + MIN; else { this.visiting = false; this.to('asleep'); this.close(); } } else if (this.state === 'asleep' && t - this.since >= this.times.visit) { this.visiting = true; this.to('hidden'); this.open(); this.tell(this.mood()); }
    this.soon();
  }
  // something new may be due earlier than the clock would wake
  soon() { if (this.stopped) return; this.clear(this.timer); const wait = Math.min(LONGEST, Math.max(250, this.due() - this.now())); this.timer = this.set(() => this.beat(), wait); }
}

module.exports = { Power, TIMES, LONGEST };
