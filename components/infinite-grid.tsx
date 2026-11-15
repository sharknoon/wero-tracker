"use client";

import { Fragment, useEffect, useRef, useState, type ReactNode } from "react";
import { ChevronDown } from "lucide-react";
import { Button } from "./ui/button";

const PAGE_SIZE = 12;

interface InfiniteGridProps<Item extends { id: string }> {
  items: Item[];
  itemLabel: string;
  children: (item: Item) => ReactNode;
}

export function InfiniteGrid<Item extends { id: string }>({
  items,
  itemLabel,
  children,
}: InfiniteGridProps<Item>) {
  const [previousItems, setPreviousItems] = useState(items);
  const [visibleCount, setVisibleCount] = useState(PAGE_SIZE);
  const loadMoreRef = useRef<HTMLDivElement>(null);

  if (items !== previousItems) {
    setPreviousItems(items);
    setVisibleCount(PAGE_SIZE);
  }

  const hasMore = visibleCount < items.length;

  useEffect(() => {
    const target = loadMoreRef.current;
    if (!hasMore || !target || typeof IntersectionObserver === "undefined") {
      return;
    }

    let active = true;
    const observer = new IntersectionObserver(
      (entries) => {
        if (active && entries.some((entry) => entry.isIntersecting)) {
          active = false;
          observer.disconnect();
          setVisibleCount((count) => Math.min(count + PAGE_SIZE, items.length));
        }
      },
      { rootMargin: "300px 0px" },
    );
    observer.observe(target);

    return () => {
      active = false;
      observer.disconnect();
    };
  }, [hasMore, items, visibleCount]);

  return (
    <>
      <div className="grid gap-4 mt-4 md:grid-cols-2 lg:grid-cols-3">
        {items.slice(0, visibleCount).map((item) => (
          <Fragment key={item.id}>{children(item)}</Fragment>
        ))}
      </div>
      {hasMore && (
        <div ref={loadMoreRef} className="flex justify-center py-4">
          <Button
            type="button"
            variant="outline"
            aria-label={`Load more ${itemLabel}`}
            onClick={() =>
              setVisibleCount((count) =>
                Math.min(count + PAGE_SIZE, items.length),
              )
            }
          >
            <ChevronDown />
            Load more
          </Button>
        </div>
      )}
    </>
  );
}