import { useEffect, useRef, useState } from "react";
import { Search } from "lucide-react";
import { useNavigate } from "react-router-dom";
import { SearchBar } from "@/components/SearchBar";
import { Button } from "@/components/ui/button";

export function SearchNavItem() {
  const [open, setOpen] = useState(false);
  const rootRef = useRef<HTMLDivElement>(null);
  const navigate = useNavigate();

  useEffect(() => {
    function onPointerDown(event: PointerEvent) {
      if (
        event.target instanceof Node &&
        !rootRef.current?.contains(event.target)
      ) {
        setOpen(false);
      }
    }
    document.addEventListener("pointerdown", onPointerDown);
    return () => document.removeEventListener("pointerdown", onPointerDown);
  }, []);

  return (
    <div className="relative" ref={rootRef}>
      <Button
        aria-expanded={open}
        className="w-full justify-start gap-3 rounded-xl px-3 py-3 text-sm text-muted-foreground"
        onClick={() => setOpen((current) => !current)}
        variant="ghost"
      >
        <Search aria-hidden="true" className="size-5" />
        Search
      </Button>
      {open && (
        <div className="absolute left-[calc(100%+0.75rem)] top-0 z-50 w-[min(22rem,calc(100vw-18rem))]">
          <SearchBar
            autoFocus
            onSubmit={(query) => {
              setOpen(false);
              navigate(`/search?q=${encodeURIComponent(query)}`);
            }}
          />
        </div>
      )}
    </div>
  );
}
