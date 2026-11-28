import { Children, isValidElement, type ReactNode } from "react";
import { sectionLabels, type SectionId } from "../lib/siteOrder";
import { SortableList } from "./SortableList";

/** DOM and keyboard order match visual order; no CSS-only reordering. */
export function OrderedSections({ children, order, onReorder, disabled }: { children: ReactNode; order: SectionId[]; onReorder?: (ids: SectionId[]) => void; disabled?: boolean }) {
  const sections = Children.toArray(children);
  const rank = (element: ReactNode) => {
    const id = isValidElement<{ id?: string }>(element) ? element.props.id : undefined;
    const index = order.indexOf(id as SectionId);
    return index < 0 ? order.length : index;
  };
  if (!onReorder) return sections.sort((left, right) => rank(left) - rank(right));
  const items = order.map(id => ({ id, content: sections.find(element => isValidElement<{id?:string}>(element) && element.props.id === id) }));
  return <SortableList items={items} onReorder={next => onReorder(next.map(item => item.id))}
    getLabel={item => sectionLabels[item.id]} label="Ordem visual das seções" disabled={disabled}
    className="site-section-sortable" itemClassName="site-section-sortable-item"
    renderItem={(item, handle) => <><div className="site-section-sortable-heading">{handle}<span>{sectionLabels[item.id]}</span></div>{item.content || <p className="site-section-sortable-empty">Seção sem conteúdo público.</p>}</>} />;
}
