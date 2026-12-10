const SOUND_STORAGE_KEY = 'mylan-connect:sound-enabled:v1'

let sharedAudioCtx: AudioContext | null = null

function getAudioContext(): AudioContext | null {
  if (typeof window === 'undefined') return null
  const Ctx =
    window.AudioContext ||
    (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext
  if (!Ctx) return null
  if (!sharedAudioCtx) {
    sharedAudioCtx = new Ctx()
  }
  if (sharedAudioCtx.state === 'suspended') {
    void sharedAudioCtx.resume().catch(() => {})
  }
  return sharedAudioCtx
}

export function isNotificationSoundEnabled(): boolean {
  try {
    return window.localStorage.getItem(SOUND_STORAGE_KEY) !== 'off'
  } catch {
    return true
  }
}

export function setNotificationSoundEnabled(enabled: boolean): void {
  try {
    window.localStorage.setItem(SOUND_STORAGE_KEY, enabled ? 'on' : 'off')
  } catch {
    // ignore storage errors
  }
}

function playTwoTone(freq1: number, freq2: number, durationMs = 170) {
  if (!isNotificationSoundEnabled()) return
  const ctx = getAudioContext()
  if (!ctx) return
  try {
    const now = ctx.currentTime
    const gain = ctx.createGain()
    gain.connect(ctx.destination)
    gain.gain.setValueAtTime(0.0001, now)
    gain.gain.exponentialRampToValueAtTime(0.12, now + 0.015)
    gain.gain.exponentialRampToValueAtTime(0.0001, now + durationMs / 1000)

    const osc = ctx.createOscillator()
    osc.type = 'sine'
    osc.frequency.setValueAtTime(freq1, now)
    osc.frequency.setValueAtTime(freq2, now + 0.075)
    osc.connect(gain)
    osc.start(now)
    osc.stop(now + durationMs / 1000 + 0.02)
  } catch {
    // Bỏ qua nếu trình duyệt chặn autoplay trước khi người dùng tương tác
  }
}

/** Âm thanh nhẹ khi có tin nhắn chat mới. */
export function playMessageChime(): void {
  playTwoTone(880, 1174.66, 175)
}

/** Âm thanh chuông ấm khi có thông báo hệ thống / phê duyệt / tin tức mới. */
export function playNotificationChime(): void {
  playTwoTone(783.99, 1046.5, 220)
}

export function getBrowserNotificationPermission(): NotificationPermission | 'unsupported' {
  if (typeof window === 'undefined' || !('Notification' in window)) return 'unsupported'
  return window.Notification.permission
}

export async function requestBrowserNotificationPermission(): Promise<
  NotificationPermission | 'unsupported'
> {
  if (typeof window === 'undefined' || !('Notification' in window)) return 'unsupported'
  if (window.Notification.permission === 'granted') return 'granted'
  try {
    return await window.Notification.requestPermission()
  } catch {
    return window.Notification.permission
  }
}

export function showBrowserNotification(
  title: string,
  body: string,
  onClick?: () => void,
  tag?: string,
): void {
  if (typeof window === 'undefined' || !('Notification' in window)) return
  if (window.Notification.permission !== 'granted') return
  try {
    const notif = new window.Notification(title, {
      body,
      icon: '/assets/brand/mylan-logo.png',
      badge: '/assets/brand/mylan-logo.png',
      tag: tag ?? `mlg-${Date.now()}`,
      silent: false,
    })
    notif.onclick = () => {
      window.focus()
      onClick?.()
      notif.close()
    }
  } catch {
    // ignore browser notification error
  }
}
