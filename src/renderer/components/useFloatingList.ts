import { useEffect, useState, type CSSProperties, type RefObject } from 'react'

const LIST_MAX_HEIGHT = 192
const GAP = 4
const ITEM_HEIGHT = 36 // approximate px per list item

/**
 * Position for a dropdown list that must escape the notification shell's
 * overflow:hidden. The list is rendered position:fixed next to `anchorRef`,
 * below it if it fits, otherwise above it (into the space the shell reserves
 * with `topReserve`). The window is never resized for the list.
 *
 * Recomputed when the item count changes, so filtering down to fewer items
 * can flip the direction (e.g. 1 result fits below).
 */
export function useFloatingList(
  anchorRef: RefObject<HTMLElement>,
  isOpen: boolean,
  itemCount: number
): CSSProperties {
  const [style, setStyle] = useState<CSSProperties>({})

  useEffect(() => {
    if (!isOpen || !anchorRef.current) return
    const rect = anchorRef.current.getBoundingClientRect()
    // At least 40px (empty-state row), at most LIST_MAX_HEIGHT; +8 for the list's padding.
    const estimatedH = Math.min(LIST_MAX_HEIGHT, Math.max(itemCount * ITEM_HEIGHT + 8, 40))
    const spaceBelow = window.innerHeight - rect.bottom - GAP
    const spaceAbove = rect.top - GAP
    const base: CSSProperties = { position: 'fixed', left: rect.left, width: rect.width, zIndex: 9999 }

    if (spaceBelow >= estimatedH) {
      setStyle({ ...base, top: rect.bottom + GAP, maxHeight: LIST_MAX_HEIGHT })
    } else {
      setStyle({
        ...base,
        bottom: window.innerHeight - rect.top + GAP,
        maxHeight: Math.min(LIST_MAX_HEIGHT, spaceAbove)
      })
    }
  }, [isOpen, itemCount, anchorRef])

  return style
}
