import { Check, Moon, Sun } from "lucide-react";
import { Button } from "@/components/ui/button";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuRadioGroup,
  DropdownMenuRadioItem,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { useTheme } from "@/context/useTheme";
import type { Theme } from "@/context/theme-context";

function isTheme(value: string): value is Theme {
  return value === "light" || value === "dark" || value === "system";
}

export function ThemeToggle() {
  const { theme, setTheme } = useTheme();

  return (
    <DropdownMenu>
      <DropdownMenuTrigger asChild>
        <Button
          aria-label="Choose appearance theme"
          className="relative"
          size="icon"
          variant="ghost"
        >
          <Sun
            aria-hidden="true"
            className="absolute size-5 rotate-0 scale-100 transition-all duration-300 dark:-rotate-90 dark:scale-0"
          />
          <Moon
            aria-hidden="true"
            className="absolute size-5 rotate-90 scale-0 transition-all duration-300 dark:rotate-0 dark:scale-100"
          />
        </Button>
      </DropdownMenuTrigger>
      <DropdownMenuContent align="end" className="w-44">
        <DropdownMenuRadioGroup
          value={theme}
          onValueChange={(value) => {
            if (isTheme(value)) {
              setTheme(value);
            }
          }}
        >
          <DropdownMenuRadioItem value="light">
            <Sun aria-hidden="true" className="size-4 text-muted-foreground" />
            Light
            {theme === "light" && (
              <Check aria-hidden="true" className="ml-auto size-4" />
            )}
          </DropdownMenuRadioItem>
          <DropdownMenuRadioItem value="dark">
            <Moon aria-hidden="true" className="size-4 text-muted-foreground" />
            Dark
            {theme === "dark" && (
              <Check aria-hidden="true" className="ml-auto size-4" />
            )}
          </DropdownMenuRadioItem>
          <DropdownMenuRadioItem value="system">
            System
            {theme === "system" && (
              <Check aria-hidden="true" className="ml-auto size-4" />
            )}
          </DropdownMenuRadioItem>
        </DropdownMenuRadioGroup>
      </DropdownMenuContent>
    </DropdownMenu>
  );
}
