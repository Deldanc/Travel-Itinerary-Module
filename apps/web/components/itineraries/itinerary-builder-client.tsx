"use client";

import {
  DndContext,
  DragEndEvent,
  KeyboardSensor,
  PointerSensor,
  closestCorners,
  useDroppable,
  useSensor,
  useSensors
} from "@dnd-kit/core";
import {
  SortableContext,
  arrayMove,
  sortableKeyboardCoordinates,
  useSortable,
  verticalListSortingStrategy
} from "@dnd-kit/sortable";
import { CSS } from "@dnd-kit/utilities";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useCallback, useEffect, useMemo, useState } from "react";
import { Bot, CheckCircle2, Clock3, Copy, DollarSign, GripVertical, Plus, Printer, RefreshCw, Share2, Trash2 } from "lucide-react";

import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Select } from "@/components/ui/select";
import { Textarea } from "@/components/ui/textarea";
import {
  createItineraryDay,
  createItineraryItem,
  deleteItinerary,
  deleteItineraryDay,
  deleteItineraryItem,
  getItinerary,
  itineraryItemTypes,
  moveItineraryItem,
  reorderItineraryDays,
  reorderItineraryItems,
  updateItinerary,
  updateItineraryDay,
  updateItineraryItem
} from "@/lib/itineraries";
import type { Itinerary, ItineraryDay, ItineraryItem, ItineraryItemPayload, ItineraryItemType } from "@/lib/itineraries";

type ItineraryBuilderClientProps = {
  itineraryId: string;
};

type ItemDraft = {
  type: ItineraryItemType;
  title: string;
};

const itemLabels: Record<ItineraryItemType, string> = {
  hotel: "Hotel",
  activity: "Activity",
  transfer: "Transfer",
  flight: "Flight",
  meal: "Meal",
  note: "Note"
};

const itemTones: Record<ItineraryItemType, "neutral" | "blue" | "green" | "amber" | "red"> = {
  hotel: "blue",
  activity: "green",
  transfer: "amber",
  flight: "blue",
  meal: "red",
  note: "neutral"
};

const mealPlanLabels = {
  EP: "EP - room only",
  CP: "CP - breakfast",
  MAP: "MAP - breakfast + dinner",
  AP: "AP - all meals"
} as const;

const mealPlanAddons: Record<keyof typeof mealPlanLabels, number> = {
  EP: 0,
  CP: 700,
  MAP: 1600,
  AP: 2600
};

const ladakhHotelCatalog = [
  { name: "Hotel Ladakh Residency", area: "Leh town", category: "3_star", baseRate: 4200, reason: "central Leh base, practical for acclimatization and market access" },
  { name: "The Bodhi Tree Ladakh", area: "Leh town", category: "4_star", baseRate: 7800, reason: "quiet Leh location, good comfort and monastery-route convenience" },
  { name: "The Grand Dragon Ladakh", area: "Leh town", category: "5_star", baseRate: 14500, reason: "premium Leh stay with reliable service and airport convenience" },
  { name: "Stone Hedge Ladakh", area: "Hunder/Diskit, Nubra", category: "3_star", baseRate: 5200, reason: "Nubra-side stay, avoids impossible same-day return to Leh" },
  { name: "Lchang Nang Retreat", area: "Sumur, Nubra", category: "4_star", baseRate: 9800, reason: "comfortable Nubra retreat with better valley routing" },
  { name: "The Kyagar Nubra", area: "Nubra Valley", category: "5_star", baseRate: 16500, reason: "premium Nubra option near valley sightseeing routes" },
  { name: "Pangong Delight Camp", area: "Spangmik/Pangong", category: "3_star", baseRate: 4800, reason: "budget lake-area camp for Pangong overnight" },
  { name: "The Pangong Inn", area: "Pangong belt", category: "4_star", baseRate: 8200, reason: "more comfortable lake-area stay with route convenience" },
  { name: "Pangong Sarai", area: "Pangong Tso", category: "5_star", baseRate: 13800, reason: "premium tented camp near the lake belt" }
] as const;

const vehicleRates = {
  innova: { label: "Innova", rate: 6200, bestFor: "2-5 guests, older but practical SUV option" },
  crysta: { label: "Crysta", rate: 7800, bestFor: "2-5 guests, more comfortable premium Ladakh SUV" },
  xylo: { label: "Xylo", rate: 6200, bestFor: "budget SUV option where available" },
  ertiga: { label: "Ertiga", rate: 5200, bestFor: "2-4 guests on lighter routes" },
  eeco_van: { label: "Eeco Van", rate: 4300, bestFor: "short Leh/local transfers" },
  tempo_traveller: { label: "Tempo Traveller", rate: 11500, bestFor: "groups and family departures" },
  force_urbania: { label: "Force Urbania", rate: 14500, bestFor: "premium 9-12 guest groups with luggage" }
} as const;

function metadataString(item: ItineraryItem, key: string, fallback = "") {
  const value = item.metadata?.[key];
  return typeof value === "string" ? value : fallback;
}

function metadataBoolean(item: ItineraryItem, key: string) {
  return item.metadata?.[key] === true;
}

function hotelOptionsFor(item: ItineraryItem) {
  const area = metadataString(item, "stay_area", item.title).toLowerCase();
  const category = metadataString(item, "accommodation_category", "3_star");
  const nearby = ladakhHotelCatalog.filter((hotel) => area.includes(hotel.area.toLowerCase().split(",")[0]) || hotel.area.toLowerCase().includes(area.split(" ")[0] ?? ""));
  const scoped = nearby.length ? nearby : ladakhHotelCatalog;
  return scoped.filter((hotel) => hotel.category === category || scoped.length <= 3);
}

function hotelCost(hotelName: string, mealPlan: keyof typeof mealPlanLabels, rooms = 1) {
  const hotel = ladakhHotelCatalog.find((item) => item.name === hotelName) ?? ladakhHotelCatalog[0];
  return (hotel.baseRate + mealPlanAddons[mealPlan]) * rooms;
}

export function ItineraryBuilderClient({ itineraryId }: ItineraryBuilderClientProps) {
  const router = useRouter();
  const [itinerary, setItinerary] = useState<Itinerary | null>(null);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [deleting, setDeleting] = useState(false);
  const [shareNotice, setShareNotice] = useState<string | null>(null);
  const [lastSavedAt, setLastSavedAt] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [itemDrafts, setItemDrafts] = useState<Record<string, ItemDraft>>({});
  const sensors = useSensors(
    useSensor(PointerSensor, { activationConstraint: { distance: 6 } }),
    useSensor(KeyboardSensor, { coordinateGetter: sortableKeyboardCoordinates }),
  );

  const loadItinerary = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      setItinerary(await getItinerary(itineraryId));
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to load itinerary");
    } finally {
      setLoading(false);
    }
  }, [itineraryId]);

  useEffect(() => {
    void loadItinerary();
  }, [loadItinerary]);

  const costTotals = useMemo(() => {
    if (!itinerary) {
      return [];
    }
    const totals = new Map<string, number>();
    itinerary.days.forEach((day) => {
      day.items.forEach((item) => {
        const currency = "INR";
        totals.set(currency, (totals.get(currency) ?? 0) + Number(item.cost_amount || 0));
      });
    });
    return Array.from(totals.entries()).map(([currency, amount]) => ({ currency, amount }));
  }, [itinerary]);

  function updateLocal(next: Itinerary) {
    setItinerary(next);
  }

  async function persist<T>(operation: () => Promise<T>, message: string) {
    setSaving(true);
    setError(null);
    try {
      const result = await operation();
      setLastSavedAt(new Date().toLocaleTimeString());
      return result;
    } catch (err) {
      setError(err instanceof Error ? err.message : message);
      await loadItinerary();
      return null;
    } finally {
      setSaving(false);
    }
  }

  async function autosaveItinerary(payload: Partial<Pick<Itinerary, "title" | "destination" | "status">>) {
    const saved = await persist(() => updateItinerary(itineraryId, payload), "Failed to autosave itinerary");
    if (saved) {
      updateLocal(saved);
    }
  }

  async function handleAddDay() {
    const saved = await persist(() => createItineraryDay(itineraryId, { title: `Day ${(itinerary?.days.length || 0) + 1}` }), "Failed to add day");
    if (saved) {
      await loadItinerary();
    }
  }

  async function handleDeleteDay(dayId: string) {
    if (!window.confirm("Delete this day and all itinerary items?")) {
      return;
    }
    await persist(() => deleteItineraryDay(itineraryId, dayId), "Failed to delete day");
    await loadItinerary();
  }

  async function handleAddItem(dayId: string) {
    const draft = itemDrafts[dayId] ?? { type: "activity", title: "" };
    if (!draft.title.trim()) {
      return;
    }
    const payload: ItineraryItemPayload = {
      type: draft.type,
      title: draft.title.trim(),
      cost_currency: "INR",
      metadata: {}
    };
    await persist(() => createItineraryItem(itineraryId, dayId, payload), "Failed to add item");
    setItemDrafts((current) => ({ ...current, [dayId]: { ...draft, title: "" } }));
    await loadItinerary();
  }

  async function handleDeleteItem(itemId: string) {
    await persist(() => deleteItineraryItem(itineraryId, itemId), "Failed to delete item");
    await loadItinerary();
  }

  async function handleDeleteItinerary() {
    if (!itinerary || !window.confirm(`Delete "${itinerary.title}"? This removes the itinerary, days, and all items.`)) {
      return;
    }
    setDeleting(true);
    setError(null);
    try {
      await deleteItinerary(itineraryId);
      router.push("/itineraries");
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to delete itinerary");
      setDeleting(false);
    }
  }

  async function handleConfirmItinerary() {
    if (!itinerary) return;
    setShareNotice(null);
    setItinerary({ ...itinerary, status: "approved" });
    const saved = await persist(() => updateItinerary(itinerary.id, { status: "approved" }), "Failed to confirm itinerary");
    if (saved) {
      updateLocal(saved);
      setShareNotice("Itinerary confirmed. You can now print, share, build quotation, or create bookings.");
    }
  }

  async function handleShareItinerary() {
    if (!itinerary || typeof window === "undefined") return;
    const shareUrl = window.location.href;
    const shareText = `${itinerary.title} - ${itinerary.destination}. ${itinerary.days.length} day plan with estimated cost ${itineraryTotal(itinerary)}.`;
    setShareNotice(null);
    try {
      if (navigator.share) {
        await navigator.share({ title: itinerary.title, text: shareText, url: shareUrl });
        setShareNotice("Share sheet opened for this itinerary.");
      } else {
        await navigator.clipboard.writeText(shareUrl);
        setShareNotice("Itinerary link copied to clipboard.");
      }
    } catch (err) {
      if (err instanceof Error && err.name === "AbortError") return;
      setShareNotice("Could not open share sheet. Copy the page URL from the browser.");
    }
  }

  async function handleCopySummary() {
    if (!itinerary || typeof navigator === "undefined") return;
    const lines = [
      itinerary.title,
      `${itinerary.destination} | ${itinerary.start_date ?? "Start date TBC"} to ${itinerary.end_date ?? "End date TBC"} | ${itinerary.traveler_count} traveller(s)`,
      `Estimated total: ${itineraryTotal(itinerary)}`,
      ...itinerary.days.map((day) => {
        const items = day.items.map((item) => item.title).join(", ");
        return `Day ${day.day_number}: ${day.title ?? "Plan"} - ${items}`;
      })
    ];
    await navigator.clipboard.writeText(lines.join("\n"));
    setShareNotice("Customer-ready itinerary summary copied.");
  }

  async function handleDragEnd(event: DragEndEvent) {
    if (!itinerary || !event.over || event.active.id === event.over.id) {
      return;
    }

    const active = event.active.data.current as { kind: "day" | "item"; dayId?: string } | undefined;
    const over = event.over.data.current as { kind: "day" | "item"; dayId?: string } | undefined;

    if (active?.kind === "day" && over?.kind === "day") {
      const oldIndex = itinerary.days.findIndex((day) => day.id === event.active.id);
      const overDayId = over.dayId ?? String(event.over.id);
      const newIndex = itinerary.days.findIndex((day) => day.id === overDayId);
      if (oldIndex < 0 || newIndex < 0) {
        return;
      }
      const nextDays = arrayMove(itinerary.days, oldIndex, newIndex).map((day, index) => ({ ...day, day_number: index + 1 }));
      updateLocal({ ...itinerary, days: nextDays });
      const saved = await persist(() => reorderItineraryDays(itineraryId, nextDays.map((day) => day.id)), "Failed to reorder days");
      if (saved) {
        updateLocal(saved);
      }
      return;
    }

    if (active?.kind !== "item") {
      return;
    }

    const sourceDayId = active.dayId;
    const targetDayId = over?.dayId;
    if (!sourceDayId || !targetDayId) {
      return;
    }

    const sourceDay = itinerary.days.find((day) => day.id === sourceDayId);
    const targetDay = itinerary.days.find((day) => day.id === targetDayId);
    const movedItem = sourceDay?.items.find((item) => item.id === event.active.id);
    if (!sourceDay || !targetDay || !movedItem) {
      return;
    }

    const overItemId = over?.kind === "item" ? String(event.over.id) : null;

    if (sourceDayId === targetDayId) {
      const oldIndex = sourceDay.items.findIndex((item) => item.id === event.active.id);
      const newIndex = overItemId ? sourceDay.items.findIndex((item) => item.id === overItemId) : sourceDay.items.length - 1;
      const nextItems = arrayMove(sourceDay.items, oldIndex, newIndex).map((item, index) => ({ ...item, position: index }));
      const next = {
        ...itinerary,
        days: itinerary.days.map((day) => (day.id === sourceDayId ? { ...day, items: nextItems } : day))
      };
      updateLocal(next);
      const saved = await persist(() => reorderItineraryItems(itineraryId, sourceDayId, nextItems.map((item) => item.id)), "Failed to reorder items");
      if (saved) {
        updateLocal(saved);
      }
      return;
    }

    const sourceItems = sourceDay.items.filter((item) => item.id !== movedItem.id).map((item, index) => ({ ...item, position: index }));
    const targetItemsBase = targetDay.items.filter((item) => item.id !== movedItem.id);
    const insertAt = overItemId ? Math.max(0, targetItemsBase.findIndex((item) => item.id === overItemId)) : targetItemsBase.length;
    const targetItems = [
      ...targetItemsBase.slice(0, insertAt),
      { ...movedItem, itinerary_day_id: targetDayId },
      ...targetItemsBase.slice(insertAt)
    ].map((item, index) => ({ ...item, position: index }));
    const next = {
      ...itinerary,
      days: itinerary.days.map((day) => {
        if (day.id === sourceDayId) {
          return { ...day, items: sourceItems };
        }
        if (day.id === targetDayId) {
          return { ...day, items: targetItems };
        }
        return day;
      })
    };
    updateLocal(next);
    const saved = await persist(() => moveItineraryItem(itineraryId, movedItem.id, targetDayId, targetItems.map((item) => item.id)), "Failed to move item");
    if (saved) {
      updateLocal(saved);
    }
  }

  if (loading && !itinerary) {
    return <div className="min-h-screen bg-background p-6 text-muted-foreground">Loading itinerary...</div>;
  }

  if (!itinerary) {
    return (
      <div className="min-h-screen bg-background p-6">
        <div className="flex flex-wrap gap-2">
          <Link className="inline-flex items-center rounded-md border border-border px-3 py-2 text-sm text-muted-foreground hover:text-foreground" href="/itineraries">
            Itineraries
          </Link>
        </div>
        <div className="mt-6 rounded-lg border border-red-200 bg-red-50 p-4 text-sm text-red-700 dark:border-red-900 dark:bg-red-950 dark:text-red-200">
          {error ?? "Itinerary not found"}
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-background">
      <header className="border-b border-border bg-card/80 px-4 py-4 md:px-6">
        <div className="flex flex-col gap-4 xl:flex-row xl:items-center xl:justify-between">
          <div className="min-w-0 flex-1">
            <Link className="mb-3 inline-flex items-center rounded-md border border-border px-3 py-2 text-sm text-muted-foreground hover:text-foreground" href="/itineraries">
              Itineraries list
            </Link>
            <div className="grid gap-3 md:grid-cols-[1.4fr_1fr_160px]">
              <Input
                value={itinerary.title}
                onChange={(event) => setItinerary({ ...itinerary, title: event.target.value })}
                onBlur={() => void autosaveItinerary({ title: itinerary.title })}
              />
              <Input
                value={itinerary.destination}
                onChange={(event) => setItinerary({ ...itinerary, destination: event.target.value })}
                onBlur={() => void autosaveItinerary({ destination: itinerary.destination })}
              />
              <Select
                value={itinerary.status}
                onChange={(event) => {
                  setItinerary({ ...itinerary, status: event.target.value });
                  void autosaveItinerary({ status: event.target.value });
                }}
              >
                <option value="draft">Draft</option>
                <option value="shared">Shared</option>
                <option value="approved">Approved</option>
              </Select>
            </div>
          </div>
          <div className="flex items-center gap-2 text-sm text-muted-foreground">
            {saving ? "Saving..." : lastSavedAt ? `Saved ${lastSavedAt}` : "Autosave ready"}
            <Button variant="outline" onClick={loadItinerary} disabled={loading}>
              <RefreshCw className="h-4 w-4" />
              Refresh
            </Button>
            <Button variant="outline" onClick={() => void handleDeleteItinerary()} disabled={deleting}>
              <Trash2 className="h-4 w-4" />
              {deleting ? "Deleting..." : "Delete itinerary"}
            </Button>
            <Button onClick={handleAddDay}>
              <Plus className="h-4 w-4" />
              Add day
            </Button>
            <Button variant="outline" onClick={() => void handleConfirmItinerary()}>
              <CheckCircle2 className="h-4 w-4" />
              Confirm
            </Button>
            <Button variant="outline" onClick={() => window.print()}>
              <Printer className="h-4 w-4" />
              Print
            </Button>
            <Button variant="outline" onClick={() => void handleShareItinerary()}>
              <Share2 className="h-4 w-4" />
              Share
            </Button>
            <Button variant="outline" onClick={() => void handleCopySummary()}>
              <Copy className="h-4 w-4" />
              Copy summary
            </Button>
            <Link className="inline-flex h-10 items-center rounded-md border border-border px-4 text-sm font-medium hover:bg-muted" href={`/quotations/itinerary/${itinerary.id}`}>
              Build quotation
            </Link>
            <Link className="inline-flex h-10 items-center rounded-md border border-border px-4 text-sm font-medium hover:bg-muted" href="/bookings">
              Open bookings
            </Link>
          </div>
        </div>
      </header>

      <main className="grid gap-4 p-4 xl:grid-cols-[1fr_320px_320px] xl:p-6">
        <section className="min-w-0 space-y-4">
          {error ? <div className="rounded-lg border border-red-200 bg-red-50 p-3 text-sm text-red-700 dark:border-red-900 dark:bg-red-950 dark:text-red-200">{error}</div> : null}
          {shareNotice ? <div className="rounded-lg border border-emerald-200 bg-emerald-50 p-3 text-sm text-emerald-700">{shareNotice}</div> : null}

          <DndContext sensors={sensors} collisionDetection={closestCorners} onDragEnd={(event) => void handleDragEnd(event)}>
            <SortableContext items={itinerary.days.map((day) => day.id)} strategy={verticalListSortingStrategy}>
              <div className="space-y-4">
                {itinerary.days.map((day) => (
                  <SortableDay
                    key={day.id}
                    day={day}
                    draft={itemDrafts[day.id] ?? { type: "activity", title: "" }}
                    onDraftChange={(draft) => setItemDrafts((current) => ({ ...current, [day.id]: draft }))}
                    onAddItem={() => void handleAddItem(day.id)}
                    onDeleteDay={() => void handleDeleteDay(day.id)}
                    onDeleteItem={(itemId) => void handleDeleteItem(itemId)}
                    onAutosaveDay={(payload) => void persist(() => updateItineraryDay(itineraryId, day.id, payload), "Failed to autosave day").then(loadItinerary)}
                    onAutosaveItem={(itemId, payload) => void persist(() => updateItineraryItem(itineraryId, itemId, payload), "Failed to autosave item").then(loadItinerary)}
                  />
                ))}
                {!itinerary.days.length ? (
                  <div className="rounded-lg border border-dashed border-border bg-card p-8 text-center text-sm text-muted-foreground">
                    Add a day to start building the itinerary.
                  </div>
                ) : null}
              </div>
            </SortableContext>
          </DndContext>

          <section className="rounded-lg border border-border bg-card p-4">
            <h2 className="mb-4 font-semibold">Timeline View</h2>
            <TimelineView itinerary={itinerary} />
          </section>
        </section>

        <CostSidebar itinerary={itinerary} costTotals={costTotals} />
        <AISidebar onSuggest={(title) => setItemDrafts((current) => ({ ...current, [itinerary.days[0]?.id ?? ""]: { type: "activity", title } }))} />
      </main>
    </div>
  );
}

function SortableDay({
  day,
  draft,
  onDraftChange,
  onAddItem,
  onDeleteDay,
  onDeleteItem,
  onAutosaveDay,
  onAutosaveItem
}: {
  day: ItineraryDay;
  draft: ItemDraft;
  onDraftChange: (draft: ItemDraft) => void;
  onAddItem: () => void;
  onDeleteDay: () => void;
  onDeleteItem: (itemId: string) => void;
  onAutosaveDay: (payload: { title?: string | null; date?: string | null }) => void;
  onAutosaveItem: (itemId: string, payload: Partial<ItineraryItemPayload>) => void;
}) {
  const { attributes, listeners, setNodeRef, transform, transition, isDragging } = useSortable({
    id: day.id,
    data: { kind: "day", dayId: day.id }
  });
  const { setNodeRef: setDropRef, isOver } = useDroppable({ id: `day:${day.id}`, data: { kind: "day", dayId: day.id } });
  const style = { transform: CSS.Transform.toString(transform), transition };

  return (
    <article ref={setNodeRef} style={style} className={`rounded-lg border border-border bg-card ${isDragging ? "opacity-60" : ""}`}>
      <div className="flex flex-col gap-3 border-b border-border p-4 md:flex-row md:items-center">
        <button className="cursor-grab text-muted-foreground" type="button" {...attributes} {...listeners}>
          <GripVertical className="h-5 w-5" />
        </button>
        <Badge tone="blue">Day {day.day_number}</Badge>
        <Input
          className="md:max-w-xs"
          defaultValue={day.title ?? ""}
          placeholder="Day title"
          onBlur={(event) => onAutosaveDay({ title: event.target.value || null })}
        />
        <Input
          className="md:max-w-44"
          defaultValue={day.date ?? ""}
          type="date"
          onBlur={(event) => onAutosaveDay({ date: event.target.value || null })}
        />
        <Button className="md:ml-auto" variant="ghost" size="sm" onClick={onDeleteDay}>
          <Trash2 className="h-4 w-4" />
        </Button>
      </div>

      <div ref={setDropRef} className={`p-4 ${isOver ? "bg-muted/50" : ""}`}>
        <SortableContext items={day.items.map((item) => item.id)} strategy={verticalListSortingStrategy}>
          <div className="space-y-3">
            {day.items.map((item) => (
              <SortableItem key={item.id} item={item} dayId={day.id} onDelete={() => onDeleteItem(item.id)} onAutosave={(payload) => onAutosaveItem(item.id, payload)} />
            ))}
          </div>
        </SortableContext>

        <div className="mt-4 grid gap-2 md:grid-cols-[160px_1fr_auto]">
          <Select value={draft.type} onChange={(event) => onDraftChange({ ...draft, type: event.target.value as ItineraryItemType })}>
            {itineraryItemTypes.map((type) => (
              <option key={type} value={type}>
                {itemLabels[type]}
              </option>
            ))}
          </Select>
          <Input placeholder="Add hotel, activity, transfer..." value={draft.title} onChange={(event) => onDraftChange({ ...draft, title: event.target.value })} />
          <Button onClick={onAddItem} disabled={!draft.title.trim()}>
            <Plus className="h-4 w-4" />
            Add item
          </Button>
        </div>
      </div>
    </article>
  );
}

function SortableItem({
  item,
  dayId,
  onDelete,
  onAutosave
}: {
  item: ItineraryItem;
  dayId: string;
  onDelete: () => void;
  onAutosave: (payload: Partial<ItineraryItemPayload>) => void;
}) {
  const { attributes, listeners, setNodeRef, transform, transition, isDragging } = useSortable({
    id: item.id,
    data: { kind: "item", dayId }
  });
  const style = { transform: CSS.Transform.toString(transform), transition };
  const category = metadataString(item, "accommodation_category", "3_star") as "3_star" | "4_star" | "5_star";
  const mealPlan = metadataString(item, "meal_plan", "MAP") as keyof typeof mealPlanLabels;
  const selectedHotel = metadataString(item, "selected_hotel", ladakhHotelCatalog.find((hotel) => hotel.category === category)?.name ?? ladakhHotelCatalog[0].name);
  const guideRequired = metadataBoolean(item, "guide_required");
  const rawVehicleType = metadataString(item, "vehicle_type", "innova");
  const vehicleType = (rawVehicleType in vehicleRates ? rawVehicleType : "innova") as keyof typeof vehicleRates;
  const rooms = Math.max(Number(item.metadata?.rooms ?? 1), 1);
  const availableHotels = hotelOptionsFor({ ...item, metadata: { ...item.metadata, accommodation_category: category } });
  const selectedHotelInfo = ladakhHotelCatalog.find((hotel) => hotel.name === selectedHotel) ?? availableHotels[0] ?? ladakhHotelCatalog[0];

  return (
    <div ref={setNodeRef} style={style} className={`rounded-md border border-border bg-background p-3 ${isDragging ? "opacity-60" : ""}`}>
      <div className="grid gap-3 md:grid-cols-[auto_120px_1fr_120px_170px_auto] md:items-start">
        <button className="mt-2 cursor-grab text-muted-foreground" type="button" {...attributes} {...listeners}>
          <GripVertical className="h-4 w-4" />
        </button>
        <Select defaultValue={item.type} onBlur={(event) => onAutosave({ type: event.currentTarget.value as ItineraryItemType })}>
          {itineraryItemTypes.map((type) => (
            <option key={type} value={type}>
              {itemLabels[type]}
            </option>
          ))}
        </Select>
        <div className="space-y-2">
          <Input defaultValue={item.title} onBlur={(event) => onAutosave({ title: event.target.value })} />
          <Textarea defaultValue={item.description ?? ""} onBlur={(event) => onAutosave({ description: event.target.value || null })} />
        </div>
        <div className="space-y-2">
          <Input defaultValue={item.starts_at ?? ""} type="time" onBlur={(event) => onAutosave({ starts_at: event.target.value || null })} />
          <Input defaultValue={item.ends_at ?? ""} type="time" onBlur={(event) => onAutosave({ ends_at: event.target.value || null })} />
        </div>
        <div className="grid grid-cols-[1fr_72px] gap-2">
          <Input defaultValue={item.cost_amount ?? ""} min="0" step="0.01" type="number" onBlur={(event) => onAutosave({ cost_amount: event.target.value || null, cost_currency: "INR" })} />
          <Input
            value="INR"
            maxLength={3}
            readOnly
          />
        </div>
        <Button variant="ghost" size="sm" onClick={onDelete}>
          <Trash2 className="h-4 w-4" />
        </Button>
      </div>
      {item.type === "hotel" ? (
        <div className="mt-3 rounded-xl border border-blue-100 bg-blue-50/60 p-3">
          <div className="mb-2 text-sm font-semibold text-blue-950">Ladakh accommodation pricing</div>
          <div className="grid gap-2 md:grid-cols-5">
            <Select
              value={category}
              onChange={(event) => {
                const nextCategory = event.target.value as "3_star" | "4_star" | "5_star";
                const nextHotel = ladakhHotelCatalog.find((hotel) => hotel.category === nextCategory)?.name ?? selectedHotel;
                onAutosave({
                  cost_amount: String(hotelCost(nextHotel, mealPlan, rooms)),
                  cost_currency: "INR",
                  metadata: { ...item.metadata, accommodation_category: nextCategory, selected_hotel: nextHotel, meal_plan: mealPlan, rooms }
                });
              }}
            >
              <option value="3_star">3 star</option>
              <option value="4_star">4 star</option>
              <option value="5_star">5 star</option>
            </Select>
            <Select
              value={selectedHotel}
              onChange={(event) => {
                const nextHotel = event.target.value;
                onAutosave({
                  title: `Stay at ${nextHotel}`,
                  cost_amount: String(hotelCost(nextHotel, mealPlan, rooms)),
                  cost_currency: "INR",
                  metadata: { ...item.metadata, selected_hotel: nextHotel, accommodation_category: category, meal_plan: mealPlan, rooms }
                });
              }}
            >
              {availableHotels.map((hotel) => (
                <option key={hotel.name} value={hotel.name}>{hotel.name}</option>
              ))}
            </Select>
            <Select
              value={mealPlan}
              onChange={(event) => {
                const nextMealPlan = event.target.value as keyof typeof mealPlanLabels;
                onAutosave({
                  cost_amount: String(hotelCost(selectedHotel, nextMealPlan, rooms)),
                  cost_currency: "INR",
                  metadata: { ...item.metadata, selected_hotel: selectedHotel, accommodation_category: category, meal_plan: nextMealPlan, rooms }
                });
              }}
            >
              {Object.entries(mealPlanLabels).map(([value, label]) => (
                <option key={value} value={value}>{label}</option>
              ))}
            </Select>
            <Input
              min="1"
              type="number"
              value={rooms}
              onChange={(event) => {
                const nextRooms = Math.max(Number(event.target.value || 1), 1);
                onAutosave({
                  cost_amount: String(hotelCost(selectedHotel, mealPlan, nextRooms)),
                  cost_currency: "INR",
                  metadata: { ...item.metadata, selected_hotel: selectedHotel, accommodation_category: category, meal_plan: mealPlan, rooms: nextRooms }
                });
              }}
            />
            <div className="rounded-lg bg-white p-2 text-xs text-blue-900">
              {selectedHotelInfo.reason}
            </div>
          </div>
          <div className="mt-3 grid gap-2 text-xs md:grid-cols-4">
            <div className="rounded-lg bg-white p-3"><span className="text-slate-500">Area</span><br /><strong>{selectedHotelInfo.area}</strong></div>
            <div className="rounded-lg bg-white p-3"><span className="text-slate-500">Category</span><br /><strong>{selectedHotelInfo.category.replace("_", " ")}</strong></div>
            <div className="rounded-lg bg-white p-3"><span className="text-slate-500">Room + meal</span><br /><strong>INR {(selectedHotelInfo.baseRate + mealPlanAddons[mealPlan]).toLocaleString("en-IN")}</strong></div>
            <div className="rounded-lg bg-white p-3"><span className="text-slate-500">Total</span><br /><strong>INR {hotelCost(selectedHotel, mealPlan, rooms).toLocaleString("en-IN")}</strong></div>
          </div>
        </div>
      ) : null}
      {item.type === "transfer" ? (
        <div className="mt-3 rounded-xl border border-amber-100 bg-amber-50/70 p-3">
          <div className="mb-2 text-sm font-semibold text-amber-950">Ladakh vehicle pricing</div>
          <div className="grid gap-2 md:grid-cols-[220px_1fr]">
            <Select
              value={vehicleType}
              onChange={(event) => {
                const nextVehicle = event.target.value as keyof typeof vehicleRates;
                onAutosave({
                  cost_amount: String(vehicleRates[nextVehicle].rate),
                  cost_currency: "INR",
                  metadata: { ...item.metadata, vehicle_type: nextVehicle }
                });
              }}
            >
              {Object.entries(vehicleRates).map(([value, vehicle]) => (
                <option key={value} value={value}>{vehicle.label} - INR {vehicle.rate}/day</option>
              ))}
            </Select>
            <div className="rounded-lg bg-white p-2 text-xs text-amber-900">{vehicleRates[vehicleType].bestFor}</div>
          </div>
        </div>
      ) : null}
      {item.type === "activity" ? (
        <div className="mt-3 rounded-xl border border-emerald-100 bg-emerald-50/70 p-3">
          <div className="mb-2 text-sm font-semibold text-emerald-950">Guide requirement</div>
          <div className="grid gap-2 md:grid-cols-[180px_1fr_1fr]">
            <Select
              value={guideRequired ? "yes" : "no"}
              onChange={(event) => {
                const required = event.target.value === "yes";
                onAutosave({
                  cost_amount: String(Math.max(Number(item.cost_amount || 0) + (required && !guideRequired ? 2500 : !required && guideRequired ? -2500 : 0), 0)),
                  cost_currency: "INR",
                  metadata: {
                    ...item.metadata,
                    guide_required: required,
                    guide_name: required ? metadataString(item, "guide_name", "Local Ladakh guide to be assigned") : "",
                    guide_phone: required ? metadataString(item, "guide_phone", "+91 99000 00000") : "",
                    guide_language: required ? metadataString(item, "guide_language", "English/Hindi") : "",
                    guide_rate: required ? "2500" : "0"
                  }
                });
              }}
            >
              <option value="no">Guide not required</option>
              <option value="yes">Guide required</option>
            </Select>
            <Input
              placeholder="Guide name"
              defaultValue={metadataString(item, "guide_name")}
              onBlur={(event) => onAutosave({ metadata: { ...item.metadata, guide_name: event.target.value } })}
            />
            <Input
              placeholder="Guide contact"
              defaultValue={metadataString(item, "guide_phone")}
              onBlur={(event) => onAutosave({ metadata: { ...item.metadata, guide_phone: event.target.value } })}
            />
          </div>
        </div>
      ) : null}
    </div>
  );
}

function CostSidebar({ itinerary, costTotals }: { itinerary: Itinerary; costTotals: Array<{ currency: string; amount: number }> }) {
  const items = itinerary.days.flatMap((day) => day.items.map((item) => ({ day, item })));
  const categoryTotals = items.reduce<Record<string, number>>((totals, { item }) => {
    totals[item.type] = (totals[item.type] ?? 0) + Number(item.cost_amount || 0);
    return totals;
  }, {});

  return (
    <aside className="rounded-lg border border-border bg-card p-4 xl:sticky xl:top-4 xl:h-[calc(100vh-2rem)] xl:overflow-y-auto">
      <div className="flex items-center gap-2">
        <DollarSign className="h-5 w-5 text-primary" />
        <h2 className="font-semibold">Cost Sidebar</h2>
      </div>
      <div className="mt-4 rounded-md bg-muted/50 p-4">
        <div className="text-sm text-muted-foreground">Estimated total</div>
        <div className="mt-1 space-y-1">
          {costTotals.length ? (
            costTotals.map((total) => (
              <div key={total.currency} className="text-2xl font-semibold">
                {total.currency} {total.amount.toFixed(2)}
              </div>
            ))
          ) : (
            <div className="text-2xl font-semibold">No costs yet</div>
          )}
        </div>
      </div>
      <div className="mt-4 grid gap-2">
        {Object.entries(categoryTotals).map(([type, amount]) => (
          <div key={type} className="flex items-center justify-between rounded-md border border-border bg-background p-3 text-sm">
            <span>{itemLabels[type as ItineraryItemType] ?? type}</span>
            <span className="font-semibold">INR {amount.toFixed(2)}</span>
          </div>
        ))}
      </div>
      <div className="mt-4 space-y-2">
        {items.map(({ day, item }) => (
          <div key={item.id} className="flex justify-between gap-3 rounded-md border border-border p-3 text-sm">
            <div>
              <Badge tone={itemTones[item.type]}>{itemLabels[item.type]}</Badge>
              <div className="mt-1 font-medium">{item.title}</div>
              <div className="text-muted-foreground">Day {day.day_number}</div>
            </div>
            <div className="font-medium">{item.cost_amount ? `INR ${Number(item.cost_amount).toLocaleString("en-IN")}` : "-"}</div>
          </div>
        ))}
        {!items.length ? <p className="text-sm text-muted-foreground">Costs appear as itinerary items are priced.</p> : null}
      </div>
    </aside>
  );
}

function AISidebar({ onSuggest }: { onSuggest: (title: string) => void }) {
  const suggestions = ["Sunset food walk", "Private airport transfer", "Boutique hotel check-in", "Old town guided tour"];

  return (
    <aside className="rounded-lg border border-border bg-card p-4 xl:sticky xl:top-4 xl:h-[calc(100vh-2rem)] xl:overflow-y-auto">
      <div className="flex items-center gap-2">
        <Bot className="h-5 w-5 text-primary" />
        <h2 className="font-semibold">AI Sidebar</h2>
      </div>
      <div className="mt-4 space-y-3">
        {suggestions.map((suggestion) => (
          <button
            key={suggestion}
            className="w-full rounded-md border border-border p-3 text-left text-sm transition hover:bg-muted"
            type="button"
            onClick={() => onSuggest(suggestion)}
          >
            <div className="font-medium">{suggestion}</div>
            <div className="mt-1 text-muted-foreground">Click to stage this as the next activity.</div>
          </button>
        ))}
      </div>
      <div className="mt-5 rounded-md bg-muted/50 p-3 text-sm text-muted-foreground">
        AI generation can later call the backend AI itinerary endpoint; this panel is wired for assisted drafting without blocking manual edits.
      </div>
    </aside>
  );
}

function itineraryTotal(itinerary: Itinerary) {
  const totals = new Map<string, number>();
  itinerary.days.forEach((day) => {
    day.items.forEach((item) => {
      const amount = Number(item.cost_amount ?? 0);
      if (!Number.isFinite(amount) || amount <= 0) return;
      totals.set("INR", (totals.get("INR") ?? 0) + amount);
    });
  });

  if (!totals.size) {
    return "cost not added";
  }

  return Array.from(totals.entries())
    .map(([currency, amount]) => `${currency} ${amount.toFixed(2)}`)
    .join(" + ");
}

export function TimelineView({ itinerary }: { itinerary: Itinerary }) {
  return (
    <div className="space-y-3">
      {itinerary.days.map((day) => (
        <div key={day.id} className="rounded-md border border-border p-3">
          <div className="font-medium">Day {day.day_number}</div>
          {day.items.map((item) => (
            <div key={item.id} className="mt-2 flex gap-3 text-sm">
              <Clock3 className="mt-0.5 h-4 w-4 text-muted-foreground" />
              <div>
                <div>{item.starts_at || "Any time"} · {item.title}</div>
                <div className="text-muted-foreground">{itemLabels[item.type]}</div>
              </div>
            </div>
          ))}
        </div>
      ))}
    </div>
  );
}
