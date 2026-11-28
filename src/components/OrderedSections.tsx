import { Children, isValidElement, type ReactNode } from "react";
import type { SectionId } from "../lib/siteOrder";

/** DOM and keyboard order match visual order; no CSS-only reordering. */
export function OrderedSections({ children, order }: { children: ReactNode; order: SectionId[] }) {
  const sections = Children.toArray(children);
  const rank = (element: ReactNode) => {
    const id = isValidElement<{ id?: string }>(element) ? element.props.id : undefined;
    const index = order.indexOf(id as SectionId);
    return index < 0 ? order.length : index;
  };
  return sections.sort((left, right) => rank(left) - rank(right));
}
