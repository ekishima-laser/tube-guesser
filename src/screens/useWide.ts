import { useSyncExternalStore } from 'react'

/** CSSで狭い画面とする幅（760px）を超えているか */
const query = matchMedia('(min-width: 761px)')

const subscribe = (onChange: () => void) => {
  query.addEventListener('change', onChange)
  return () => query.removeEventListener('change', onChange)
}

export const useWide = () => useSyncExternalStore(subscribe, () => query.matches)
