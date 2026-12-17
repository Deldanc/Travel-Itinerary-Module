"use client";

import { useCallback, useState } from "react";
import { AlertCircle, CheckCircle2, Loader, Plus } from "lucide-react";

import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { createBulkBookingsFromItinerary } from "@/lib/bookings";
import type { ItineraryDay } from "@/lib/itineraries";

type CreateBookingsDialogProps = {
  itineraryId: string;
  days: ItineraryDay[];
  onSuccess?: () => void;
  onClose?: () => void;
};

type ItemCheckbox = {
  id: string;
  day_number: number;
  title: string;
  type: string;
  cost_amount?: number;
  checked: boolean;
};

export function CreateBookingsDialog({
  itineraryId,
  days,
  onSuccess,
  onClose
}: CreateBookingsDialogProps) {
  const [items, setItems] = useState<ItemCheckbox[]>(() => {
    const all: ItemCheckbox[] = [];
    days.forEach((day) => {
      day.items?.forEach((item) => {
        if (item.type !== "note") {
          all.push({
            id: item.id,
            day_number: day.day_number,
            title: item.title,
            type: item.type,
            cost_amount: Number(item.cost_amount ?? 0),
            checked: true
          });
        }
      });
    });
    return all;
  });

  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [results, setResults] = useState<
    Array<{ title: string; success: boolean; message?: string }>
  >([]);
  const [completed, setCompleted] = useState(false);

  const handleToggleItem = useCallback((id: string) => {
    setItems((current) =>
      current.map((item) =>
        item.id === id ? { ...item, checked: !item.checked } : item
      )
    );
  }, []);

  const handleSelectAll = useCallback(() => {
    setItems((current) => current.map((item) => ({ ...item, checked: true })));
  }, []);

  const handleSelectNone = useCallback(() => {
    setItems((current) => current.map((item) => ({ ...item, checked: false })));
  }, []);

  const selectedItems = items.filter((item) => item.checked);

  async function handleCreateBookings() {
    if (!selectedItems.length) {
      setError("Select at least one item");
      return;
    }

    setLoading(true);
    setError(null);
    setResults([]);

    try {
      const responses = await createBulkBookingsFromItinerary(
        itineraryId,
        selectedItems
      );

      const processedResults = selectedItems.map((item, index) => {
        const response = responses[index];
        if (response instanceof Error) {
          return {
            title: item.title,
            success: false,
            message: response.message
          };
        }
        if ("error" in response) {
          return {
            title: item.title,
            success: false,
            message: response.message
          };
        }
        return {
          title: item.title,
          success: true
        };
      });

      setResults(processedResults);
      setCompleted(true);

      const successCount = processedResults.filter((r) => r.success).length;
      if (successCount === selectedItems.length) {
        setTimeout(() => {
          onSuccess?.();
          onClose?.();
        }, 1500);
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to create bookings");
    } finally {
      setLoading(false);
    }
  }

  if (completed) {
    return (
      <div className="space-y-4 p-4">
        <div>
          <h3 className="font-semibold">Booking Creation Results</h3>
          <p className="text-sm text-muted-foreground mt-1">
            {results.filter((r) => r.success).length} of {results.length} bookings created successfully
          </p>
        </div>

        <div className="max-h-64 space-y-2 overflow-y-auto border border-border rounded-lg p-3 bg-muted/30">
          {results.map((result, index) => (
            <div key={index} className="flex items-start gap-2 text-sm">
              {result.success ? (
                <CheckCircle2 className="h-4 w-4 text-green-600 flex-shrink-0 mt-0.5" />
              ) : (
                <AlertCircle className="h-4 w-4 text-red-600 flex-shrink-0 mt-0.5" />
              )}
              <div className="flex-1">
                <p className={result.success ? "text-foreground" : "text-red-600"}>
                  {result.title}
                </p>
                {result.message && (
                  <p className="text-xs text-muted-foreground">{result.message}</p>
                )}
              </div>
            </div>
          ))}
        </div>

        <div className="flex gap-2">
          <Button variant="outline" onClick={onClose}>
            Close
          </Button>
          <Button onClick={handleCreateBookings} disabled={loading}>
            Create More
          </Button>
        </div>
      </div>
    );
  }

  return (
    <div className="space-y-4 p-4">
      <div>
        <h3 className="font-semibold">Create Bookings from Itinerary</h3>
        <p className="text-sm text-muted-foreground mt-1">
          Automatically create booking records for selected itinerary items. Each item becomes
          a trackable booking with status, supplier info, and confirmation tracking.
        </p>
      </div>

      <div className="flex gap-2 border-b border-border pb-3">
        <Button
          size="sm"
          variant="outline"
          onClick={handleSelectAll}
        >
          Select All
        </Button>
        <Button
          size="sm"
          variant="outline"
          onClick={handleSelectNone}
        >
          Clear
        </Button>
        <div className="flex-1" />
        <span className="text-xs text-muted-foreground py-2">
          {selectedItems.length} of {items.length} selected
        </span>
      </div>

      <div className="max-h-80 space-y-2 overflow-y-auto border border-border rounded-lg p-3 bg-muted/30">
        {items.length === 0 ? (
          <p className="text-center text-sm text-muted-foreground py-4">
            No items available to create bookings
          </p>
        ) : (
          items.map((item) => (
            <label
              key={item.id}
              className="flex items-start gap-3 rounded-md p-2 hover:bg-muted cursor-pointer"
            >
              <input
                type="checkbox"
                checked={item.checked}
                onChange={() => handleToggleItem(item.id)}
                className="mt-1"
              />
              <div className="flex-1">
                <div className="flex items-center gap-2 flex-wrap">
                  <span className="font-medium text-sm">{item.title}</span>
                  <Badge tone={typeToBadgeTone(item.type)} className="text-xs">
                    {item.type}
                  </Badge>
                  <span className="text-xs text-muted-foreground">
                    Day {item.day_number}
                  </span>
                </div>
                <p className="text-xs text-muted-foreground mt-1">
                  Cost: ₹{item.cost_amount?.toLocaleString() || "0"}
                </p>
              </div>
            </label>
          ))
        )}
      </div>

      {error && (
        <div className="rounded-lg border border-red-200 bg-red-50 p-3 text-sm text-red-700 dark:border-red-900 dark:bg-red-950 dark:text-red-200">
          {error}
        </div>
      )}

      <div className="flex gap-2">
        <Button variant="outline" onClick={onClose} disabled={loading}>
          Cancel
        </Button>
        <Button
          onClick={handleCreateBookings}
          disabled={!selectedItems.length || loading}
        >
          {loading ? (
            <>
              <Loader className="h-4 w-4 animate-spin mr-2" />
              Creating...
            </>
          ) : (
            <>
              <Plus className="h-4 w-4 mr-2" />
              Create {selectedItems.length} Booking{selectedItems.length === 1 ? "" : "s"}
            </>
          )}
        </Button>
      </div>
    </div>
  );
}

function typeToBadgeTone(
  type: string
): "blue" | "green" | "amber" | "neutral" | "red" {
  const tones: Record<string, "blue" | "green" | "amber" | "neutral" | "red"> = {
    hotel: "blue",
    activity: "green",
    transfer: "amber",
    flight: "amber",
    meal: "green",
    note: "neutral"
  };
  return tones[type] || "neutral";
}
