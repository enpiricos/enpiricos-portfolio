import { useEffect, useId, useLayoutEffect, useRef, useState, type KeyboardEvent, type PointerEvent, type ReactNode } from "react";
import "./SortableList.css";

export interface SortableListProps<T extends { id: string }> {
  items: readonly T[];
  onReorder: (items: T[]) => void;
  renderItem: (item: T, handle: ReactNode) => ReactNode;
  getLabel: (item: T) => string;
  label: string;
  disabled?: boolean;
  /** Applied to the ul/ol, so collection grid selectors keep working. */
  className?: string;
  orientation?: "vertical" | "horizontal";
  as?: "ul" | "ol";
  itemClassName?: string;
}

type Drag = {
  id: string;
  name: string;
  original: string[];
  order: string[];
  orientation: "vertical" | "horizontal";
  pointer?: { id: number; x: number; y: number };
};

const sameOrder = (left: readonly string[], right: readonly string[]) =>
  left.length === right.length && left.every((id, index) => id === right[index]);

/** Controlled collection: hover/arrow movement is a draft; only a changed drop emits. IDs must be unique. */
export function SortableList<T extends { id: string }>({
  items, onReorder, renderItem, getLabel, label, disabled = false,
  className, orientation = "vertical", as: List = "ol", itemClassName,
}: SortableListProps<T>) {
  const root = useRef<HTMLDivElement>(null);
  const handles = useRef(new Map<string, HTMLButtonElement>());
  const current = useRef<Drag | null>(null);
  const pendingFocus = useRef<string | null>(null);
  const pendingScroll = useRef(false);
  const [drag, setDrag] = useState<Drag | null>(null);
  const [status, setStatus] = useState("");
  const instructions = useId();
  const ids = items.map(item => item.id);
  const valid = (value: Drag) => !disabled && value.orientation === orientation && sameOrder(value.original, ids);
  const visibleDrag = drag && valid(drag) ? drag : null;
  const byId = new Map(items.map(item => [item.id, item]));
  const displayed = visibleDrag ? visibleDrag.order.map(id => byId.get(id)!) : items;

  function finish(commit: boolean) {
    const value = current.current;
    if (!value) return;
    current.current = null;
    pendingFocus.current = value.id;
    pendingScroll.current = !value.pointer;
    setDrag(null);
    const capture = root.current;
    if (value.pointer && capture?.hasPointerCapture(value.pointer.id)) {
      capture.releasePointerCapture(value.pointer.id);
    }
    const accepted = commit && valid(value);
    setStatus(accepted ? `${value.name}: ordenação confirmada, posição ${value.order.indexOf(value.id) + 1} de ${items.length}.` : `${value.name}: ordenação cancelada.`);
    if (accepted && !sameOrder(value.original, value.order)) {
      // New array, original objects; never sort/splice the caller's array.
      onReorder(value.order.map(id => byId.get(id)!));
    }
  }

  function begin(item: T, pointer?: Drag["pointer"]) {
    if (disabled || current.current || items.length < 2) return;
    const value: Drag = { id: item.id, name: getLabel(item), original: ids, order: [...ids], orientation, pointer };
    current.current = value;
    setDrag(value);
    setStatus(`${value.name}: selecionado, posição ${ids.indexOf(item.id) + 1} de ${items.length}. Use as setas para mover, Enter para confirmar ou Escape para cancelar.`);
  }

  function moveTo(target: string) {
    const value = current.current;
    if (!value || !valid(value)) return;
    const from = value.order.indexOf(value.id);
    const to = value.order.indexOf(target);
    if (to < 0 || from === to) return;
    const order = [...value.order];
    order.splice(to, 0, ...order.splice(from, 1));
    const next = { ...value, order };
    current.current = next;
    setDrag(next);
    setStatus(`${value.name}: posição ${to + 1} de ${order.length}.`);
  }

  function hitTest(x: number, y: number) {
    const container = root.current;
    const element = container?.ownerDocument.elementFromPoint(x, y);
    let item = element?.closest<HTMLElement>("[data-sortable-id]");
    // A parent section can be hit through a nested collection. A child can
    // only target its own items, never an ancestor or a sibling collection.
    while (item && container?.contains(item)) {
      if (item.closest("[data-sortable-list]") === container) {
        const value = current.current;
        if (!value) return;
        const target = item.dataset.sortableId!;
        const from = value.order.indexOf(value.id);
        const to = value.order.indexOf(target);
        const bounds = item.getBoundingClientRect();
        const position = orientation === "horizontal" ? x : y;
        const middle = orientation === "horizontal" ? bounds.x + bounds.width / 2 : bounds.y + bounds.height / 2;
        // Crossing the midpoint prevents a short item from oscillating on a
        // taller neighbour after the DOM moves under a stationary pointer.
        if ((from < to && position >= middle + 1) || (from > to && position <= middle - 1)) moveTo(target);
        return;
      }
      item = item.parentElement?.closest<HTMLElement>("[data-sortable-id]");
    }
  }

  function pointerDown(event: PointerEvent<HTMLButtonElement>, item: T) {
    if (event.button !== 0 || !event.isPrimary || disabled || current.current || items.length < 2) return;
    // Capture on the stable root: moving a keyed item must not lose capture.
    root.current!.setPointerCapture(event.pointerId);
    event.preventDefault();
    event.currentTarget.focus({ preventScroll: true });
    begin(item, { id: event.pointerId, x: event.clientX, y: event.clientY });
  }

  function pointerMove(event: PointerEvent<HTMLDivElement>) {
    const value = current.current;
    if (!value?.pointer || value.pointer.id !== event.pointerId) return;
    value.pointer.x = event.clientX;
    value.pointer.y = event.clientY;
    hitTest(event.clientX, event.clientY);
  }

  function keyDown(event: KeyboardEvent<HTMLButtonElement>, item: T) {
    if (disabled || event.altKey || event.ctrlKey || event.metaKey) return;
    const value = current.current;
    if (!value) {
      if ((event.key === " " || event.key === "Enter") && !event.repeat) {
        event.preventDefault();
        begin(item);
      }
      return;
    }
    if (value.pointer || value.id !== item.id) return;
    if (event.key === "Escape" || event.key === "Enter" || event.key === " ") {
      event.preventDefault();
      if (!event.repeat) finish(event.key !== "Escape");
      return;
    }
    const backward = orientation === "horizontal" ? "ArrowLeft" : "ArrowUp";
    const forward = orientation === "horizontal" ? "ArrowRight" : "ArrowDown";
    if (event.key === backward || event.key === forward) {
      event.preventDefault();
      const index = value.order.indexOf(value.id) + (event.key === backward ? -1 : 1);
      if (index >= 0 && index < value.order.length) moveTo(value.order[index]);
    }
  }

  // External collection changes/disable invalidate a draft instead of emitting stale data.
  useEffect(() => {
    if (current.current && !valid(current.current)) finish(false);
  });

  useLayoutEffect(() => {
    const id = visibleDrag?.id ?? pendingFocus.current;
    const handle = id === null || id === undefined ? undefined : handles.current.get(id);
    handle?.focus({ preventScroll: true });
    if ((visibleDrag && !visibleDrag.pointer) || pendingScroll.current) {
      handle?.closest("[data-sortable-id]")?.scrollIntoView({ block: "nearest", inline: "nearest", behavior: "instant" });
    }
    pendingFocus.current = null;
    pendingScroll.current = false;
  }, [drag, items]);

  useEffect(() => {
    if (!drag) return;
    const escape = (event: globalThis.KeyboardEvent) => {
      if (event.key === "Escape") {
        event.preventDefault();
        finish(false);
      }
    };
    window.addEventListener("keydown", escape);
    return () => window.removeEventListener("keydown", escape);
  });

  const pointerId = visibleDrag?.pointer?.id;
  useEffect(() => {
    if (pointerId === undefined) return;
    let frame = 0;
    let previous = 0;
    const tick = (now: number) => {
      const value = current.current;
      if (!value?.pointer || value.pointer.id !== pointerId) return;
      const { x, y } = value.pointer;
      const edge = 64;
      const speed = (position: number, extent: number) => position < edge
        ? -Math.min(1, (edge - position) / edge)
        : position > extent - edge ? Math.min(1, (position - extent + edge) / edge) : 0;
      const elapsed = previous ? Math.min(now - previous, 64) : 16;
      previous = now;
      // A stationary finger still scrolls and discovers new targets every frame.
      window.scrollBy({ left: orientation === "horizontal" ? speed(x, window.innerWidth) * elapsed * 0.9 : 0,
        top: speed(y, window.innerHeight) * elapsed * 0.9, behavior: "instant" });
      hitTest(x, y);
      frame = requestAnimationFrame(tick);
    };
    frame = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(frame);
  }, [pointerId, orientation]);

  useEffect(() => () => {
    const value = current.current;
    current.current = null;
    if (value?.pointer && root.current?.hasPointerCapture(value.pointer.id)) root.current.releasePointerCapture(value.pointer.id);
  }, []);

  return (
    <div ref={root} className="sortable-list" data-sortable-list="" data-orientation={orientation} data-sortable-dragging={!!visibleDrag || undefined}
      onPointerMove={pointerMove}
      onPointerUp={event => {
        if (current.current?.pointer?.id === event.pointerId) {
          hitTest(event.clientX, event.clientY);
          finish(true);
        }
      }}
      onPointerCancel={event => { if (current.current?.pointer?.id === event.pointerId) finish(false); }}
      onLostPointerCapture={event => { if (current.current?.pointer?.id === event.pointerId) finish(false); }}>
      <p id={instructions} className="sortable-list__sr-only">Pressione Espaço ou Enter para arrastar. Use as setas para mover, Enter para soltar e Escape para cancelar.</p>
      <List className={["sortable-list__items", className].filter(Boolean).join(" ")} aria-label={label} role="list">
        {displayed.map(item => (
          <li key={item.id} data-sortable-id={item.id} data-sortable-active={visibleDrag?.id === item.id || undefined}
            className={["sortable-list__item", itemClassName].filter(Boolean).join(" ")}>
            {renderItem(item, <button type="button" className="sortable-handle" data-sortable-handle={item.id}
              ref={element => { if (element) handles.current.set(item.id, element); else handles.current.delete(item.id); }}
              aria-label={`Arrastar ${getLabel(item)}`} aria-describedby={instructions} aria-pressed={visibleDrag?.id === item.id}
              disabled={disabled || items.length < 2} onPointerDown={event => pointerDown(event, item)} onKeyDown={event => keyDown(event, item)}>
              <svg aria-hidden="true" width="20" height="20" viewBox="0 0 20 20" fill="currentColor">
                {[5, 10, 15].flatMap(y => [7, 13].map(x => <circle key={`${x}-${y}`} cx={x} cy={y} r="1.5" />))}
              </svg>
            </button>)}
          </li>
        ))}
      </List>
      <div className="sortable-list__sr-only" role="status" aria-live="polite" aria-atomic="true">{status}</div>
    </div>
  );
}
