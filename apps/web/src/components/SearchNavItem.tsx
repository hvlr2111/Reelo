import { useEffect, useRef, useState } from "react";
import { Search } from "lucide-react";
import { useLocation, useNavigate } from "react-router-dom";
import { SearchBar } from "@/components/SearchBar";
import { Button } from "@/components/ui/button";

export function SearchNavItem() {
  const [openPath, setOpenPath] = useState<string | null>(null);
  const rootRef = useRef<HTMLDivElement>(null);
  const navigate = useNavigate();
  const { pathname } = useLocation();
  const open = openPath === pathname;

  useEffect(() => {
    function onPointerDown(event: PointerEvent) {
      if (
        event.target instanceof Node &&
        !rootRef.current?.contains(event.target)
      ) {
        setOpenPath(null);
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
        onClick={() => setOpenPath(open ? null : pathname)}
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
              setOpenPath(null);
              navigate(`/search?q=${encodeURIComponent(query)}`);
            }}
          />
        </div>
      )}
    </div>
  );
}
