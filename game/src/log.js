// The discovery log: every survey, anomaly and event, timestamped by mission time.
// The panel on the right of the screen shows the newest entries first.
export function createLog() {
  const entries = [];
  return {
    entries,
    add(time, text) {
      const minutes = Math.floor(time / 60);
      const seconds = Math.floor(time % 60);
      const stamp = `T+${String(minutes).padStart(2, '0')}:${String(seconds).padStart(2, '0')}`;
      entries.unshift({ stamp, text });
      if (entries.length > 40) entries.length = 40;
    },
  };
}
