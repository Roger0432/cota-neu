import { useEffect, useState } from 'react'

// Align with the five-minute CDN lifetime and local midnight. Sleeping tabs
// catch up in one request on resume, including browser back/forward restores.
const interval = 5 * 60000

export function useRefreshTime() {
  const [now, setNow] = useState(Date.now)
  useEffect(() => {
    let timer: number
    function check() {
      window.clearTimeout(timer)
      if (document.hidden) return
      const time = Date.now()
      setNow(last => Math.floor(time / interval) === Math.floor(last / interval) ? last : time)
      timer = window.setTimeout(check, interval - time % interval)
    }
    check()
    document.addEventListener('visibilitychange', check)
    window.addEventListener('pageshow', check)
    return () => {
      window.clearTimeout(timer)
      document.removeEventListener('visibilitychange', check)
      window.removeEventListener('pageshow', check)
    }
  }, [])
  return now
}
