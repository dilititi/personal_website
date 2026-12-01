import { useEffect, useRef, useState } from 'react'

function dropSlot(list, x, y) {
  if (!list) return null
  const bounds = list.getBoundingClientRect()
  const pane = list.closest('.ce-main')?.getBoundingClientRect()
  if (
    x < bounds.left ||
    x > bounds.right ||
    y < Math.max(bounds.top, pane?.top ?? 0) ||
    y > Math.min(bounds.bottom, pane?.bottom ?? window.innerHeight)
  ) {
    return null
  }
  const cards = [...list.children].filter(card => card.classList.contains('ce-arr-card'))
  const slot = cards.findIndex(card => {
    const bounds = card.getBoundingClientRect()
    return y < bounds.top + bounds.height / 2
  })
  return slot < 0 ? cards.length : slot
}

export function useWorkReorder(move) {
  const listRef = useRef(null)
  const session = useRef(null)
  const [drag, setDrag] = useState(null)

  useEffect(
    () => () => {
      if (session.current) cancelAnimationFrame(session.current.frame)
    },
    [],
  )

  const handlePointerDown = (event, from) => {
    if (!event.isPrimary || event.button !== 0 || session.current) return
    const handle = event.currentTarget
    handle.setPointerCapture(event.pointerId)
    session.current = {
      id: event.pointerId,
      from,
      startY: event.clientY,
      x: event.clientX,
      y: event.clientY,
      active: false,
      frame: 0,
    }
  }

  const handlePointerMove = event => {
    const current = session.current
    if (!current || current.id !== event.pointerId) return
    current.x = event.clientX
    current.y = event.clientY
    if (current.active || Math.abs(current.y - current.startY) < 5) return
    current.active = true
    const pane = listRef.current?.closest('.ce-main')

    const tick = () => {
      if (session.current !== current) return
      if (pane) {
        const bounds = pane.getBoundingClientRect()
        const edge = 44
        if (current.y < bounds.top + edge) {
          pane.scrollTop -= Math.min(18, (bounds.top + edge - current.y) / 3)
        } else if (current.y > bounds.bottom - edge) {
          pane.scrollTop += Math.min(18, (current.y - bounds.bottom + edge) / 3)
        }
      }
      const slot = dropSlot(listRef.current, current.x, current.y)
      setDrag(previous =>
        previous?.from === current.from && previous.slot === slot
          ? previous
          : { from: current.from, slot },
      )
      current.frame = requestAnimationFrame(tick)
    }
    tick()
  }

  const clear = () => {
    if (!session.current) return
    cancelAnimationFrame(session.current.frame)
    session.current = null
    setDrag(null)
  }

  const handlePointerEnd = event => {
    const current = session.current
    if (!current || event.pointerId !== current.id) return
    const slot =
      current.active && event.type === 'pointerup'
        ? dropSlot(listRef.current, event.clientX, event.clientY)
        : null
    clear()
    if (slot !== null) move(current.from, slot > current.from ? slot - 1 : slot)
  }

  const handle = from => ({
    onPointerDown: event => handlePointerDown(event, from),
    onPointerMove: handlePointerMove,
    onPointerUp: handlePointerEnd,
    onPointerCancel: handlePointerEnd,
    onLostPointerCapture: handlePointerEnd,
    onKeyDown: event => {
      if (event.key === 'Escape' && session.current) {
        event.stopPropagation()
        clear()
      }
      if (event.key !== 'ArrowUp' && event.key !== 'ArrowDown') return
      event.preventDefault()
      move(from, from + (event.key === 'ArrowUp' ? -1 : 1))
    },
  })

  return { listRef, drag, handle }
}
