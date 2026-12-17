"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import { MapPin, Search } from "lucide-react";

import { Input } from "@/components/ui/input";
import { destinationSuggestions, searchDestinations, type DestinationSuggestion } from "@/lib/destinations";

type DestinationComboboxProps = {
  value: string;
  onChange: (value: string, suggestion?: DestinationSuggestion) => void;
  placeholder?: string;
  required?: boolean;
};

export function DestinationCombobox({ value, onChange, placeholder = "Search destination, hotel, or experience", required }: DestinationComboboxProps) {
  const [open, setOpen] = useState(false);
  const closeTimer = useRef<number | null>(null);
  const suggestions = useMemo(() => searchDestinations(value), [value]);
  const selected = useMemo(
    () => destinationSuggestions.find((destination) => destination.name.toLowerCase() === value.trim().toLowerCase()),
    [value],
  );

  useEffect(() => {
    return () => {
      if (closeTimer.current !== null) {
        window.clearTimeout(closeTimer.current);
      }
    };
  }, []);

  return (
    <div className="relative">
      <div className="relative">
        <Search className="pointer-events-none absolute left-3 top-3 h-4 w-4 text-muted-foreground" />
        <Input
          required={required}
          className="pl-9"
          placeholder={placeholder}
          value={value}
          onBlur={() => {
            closeTimer.current = window.setTimeout(() => setOpen(false), 150);
          }}
          onChange={(event) => {
            if (closeTimer.current !== null) {
              window.clearTimeout(closeTimer.current);
              closeTimer.current = null;
            }
            onChange(event.target.value);
            setOpen(true);
          }}
          onFocus={() => setOpen(true)}
        />
      </div>
      {open ? (
        <div className="absolute z-40 mt-2 max-h-80 w-full overflow-auto rounded-xl border border-border bg-card p-2 shadow-xl">
          {suggestions.length ? (
            suggestions.map((destination) => (
              <button
                key={destination.name}
                type="button"
                className="w-full rounded-lg p-3 text-left transition hover:bg-muted"
                onMouseDown={(event) => event.preventDefault()}
                onClick={() => {
                  onChange(destination.name, destination);
                  setOpen(false);
                }}
              >
                <div className="flex items-start gap-3">
                  <MapPin className="mt-0.5 h-4 w-4 shrink-0 text-blue-600" />
                  <div className="min-w-0">
                    <div className="font-medium">{destination.name}</div>
                    <div className="text-xs text-muted-foreground">{destination.region}, {destination.country} • {destination.bestSeason}</div>
                    <div className="mt-1 text-xs leading-5 text-muted-foreground">{destination.highlights.slice(0, 4).join(" • ")}</div>
                  </div>
                </div>
              </button>
            ))
          ) : (
            <div className="p-3 text-sm text-muted-foreground">No saved destination match. You can still type a custom place.</div>
          )}
        </div>
      ) : null}
      {selected ? (
        <div className="mt-2 rounded-xl border border-blue-100 bg-blue-50 p-3 text-xs leading-5 text-blue-900">
          <div className="font-medium">{selected.bestFor}</div>
          <div>Known hotels: {selected.hotels.slice(0, 3).join(", ")}</div>
          <div>Budget guide: {selected.budgetHint}</div>
        </div>
      ) : null}
    </div>
  );
}
