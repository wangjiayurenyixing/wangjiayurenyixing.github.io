// The socket contains no account, token, story ID or text. A batched notification
// just tells the current view to fetch fresh data using its own permissions.
export function observeLibrary({ addresses, refresh, busy }) {
  let socket, reconnect, scheduled, heartbeat, watchdog, fallback
  let attempt = 0, pending = false, running = false, connected = false, fallbackStarted = false
  const visible = () => !document.hidden && navigator.onLine !== false

  async function flush() {
    scheduled = null
    if (!pending || running || !visible()) return
    if (busy()) { scheduled = setTimeout(flush, 700); return }
    pending = false
    running = true
    try { await refresh() }
    catch { if (visible()) queue(5500) }
    finally {
      running = false
      if (pending && !scheduled) queue()
    }
  }
  function queue(ms = 230) {
    pending = true
    // Keep the first deadline so a burst of writes cannot postpone refresh forever.
    if (!scheduled) scheduled = setTimeout(flush, ms)
  }
  function stop() {
    clearTimeout(reconnect); clearTimeout(watchdog); clearInterval(heartbeat)
    clearInterval(fallback); fallbackStarted = false; clearTimeout(scheduled); scheduled = null
    const old = socket
    socket = null
    old?.close()
  }
  function retry(ws) {
    if (socket !== ws) return
    socket = null
    clearTimeout(watchdog); clearInterval(heartbeat)
    ws?.close()
    if (!visible()) return
    if (!fallbackStarted) {
      clearInterval(fallback)
      fallbackStarted = true
      fallback = setInterval(() => queue(), 12000)
    }
    reconnect = setTimeout(connect, Math.min(30000, 1400 * 2 ** Math.min(attempt++, 5)) + Math.random() * 800)
  }
  function connect() {
    if (!visible() || socket) return
    const routes = addresses()
    const url = new URL('/api/live', routes[attempt % routes.length] || location.origin)
    url.protocol = url.protocol === 'https:' ? 'wss:' : 'ws:'
    let ws
    try { socket = ws = new WebSocket(url) }
    catch { socket = null; retry(null); return }
    watchdog = setTimeout(() => retry(ws), 10000)
    ws.onopen = () => {
      if (socket !== ws) return
      clearTimeout(watchdog); clearInterval(fallback); fallbackStarted = false
      if (connected || attempt) queue()
      connected = true
      attempt = 0
      heartbeat = setInterval(() => {
        if (ws.readyState !== 1) return retry(ws)
        ws.send('ping')
        watchdog = setTimeout(() => retry(ws), 12000)
      }, 43000)
      // Recover a missed invalidation even on a connection that looks healthy.
      fallback = setInterval(() => queue(), 120000)
    }
    ws.onmessage = ({data}) => {
      if (socket !== ws) return
      if (data === 'pong') clearTimeout(watchdog)
      if (data === 'refresh') queue()
    }
    ws.onclose = ws.onerror = () => retry(ws)
  }
  function resume() { stop(); if (visible()) { connect(); queue() } }
  document.addEventListener('visibilitychange', resume)
  window.addEventListener('online', resume)
  window.addEventListener('offline', stop)
  window.addEventListener('pagehide', stop)
  window.addEventListener('pageshow', e => { if (e.persisted) resume() })
  window.addEventListener('focus', () => { if (visible()) queue() })
  connect()
  return { queue }
}
