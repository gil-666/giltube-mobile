// Counts the seconds a track actually plays (seeks don't count) and reports a
// listen once per play: after 30 seconds, or 80% of a shorter track.
export const createListenTracker = (report: (trackId: string, seconds: number) => void) => {
  let trackId = ''
  let lastPosition = 0
  let heard = 0
  let reported = false
  return {
    update(currentTrackId: string | undefined, position: number, duration: number) {
      if (!currentTrackId) return
      if (currentTrackId !== trackId || (reported && position < 1 && lastPosition > 5)) {
        trackId = currentTrackId
        heard = 0
        reported = false
        lastPosition = position
        return
      }
      const delta = position - lastPosition
      lastPosition = position
      if (delta > 0 && delta < 2) heard += delta
      const threshold = duration > 0 && duration < 37.5 ? duration * 0.8 : 30
      if (!reported && heard >= threshold) {
        reported = true
        report(trackId, heard)
      }
    },
    // A repeat of the same track counts again.
    ended() {
      lastPosition = 0
      heard = 0
      reported = false
    },
  }
}
