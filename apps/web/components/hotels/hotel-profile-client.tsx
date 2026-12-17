"use client";

import Link from "next/link";
import { useCallback, useEffect, useState } from "react";
import type { FormEvent } from "react";
import { ArrowLeft, Plus, RefreshCw, Trash2 } from "lucide-react";

import { HotelFormDialog } from "@/components/hotels/hotel-form-dialog";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Select } from "@/components/ui/select";
import {
  createHotelAvailability,
  createHotelImage,
  createHotelRate,
  createRoomType,
  deleteHotelAvailability,
  deleteHotelImage,
  deleteHotelRate,
  deleteRoomType,
  getHotel,
  updateHotel
} from "@/lib/hotels";
import type { HotelAvailabilityPayload, HotelImagePayload, HotelPayload, HotelProfile, HotelRatePayload, HotelRoomTypePayload } from "@/lib/hotels";

type HotelProfileClientProps = {
  hotelId: string;
};

const emptyRoomType = {
  name: "",
  occupancy: 2,
  description: ""
};

const emptyRate = {
  room_type_id: "",
  starts_on: "",
  ends_on: "",
  currency: "USD",
  base_rate: "",
  markup_percent: "0",
  availability: ""
};

const emptyAvailability = {
  room_type_id: "",
  date: "",
  available_rooms: "",
  stop_sell: false
};

const emptyImage = {
  url: "",
  alt_text: "",
  position: 0
};

export function HotelProfileClient({ hotelId }: HotelProfileClientProps) {
  const [hotel, setHotel] = useState<HotelProfile | null>(null);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [editOpen, setEditOpen] = useState(false);
  const [roomTypeForm, setRoomTypeForm] = useState(emptyRoomType);
  const [rateForm, setRateForm] = useState(emptyRate);
  const [availabilityForm, setAvailabilityForm] = useState(emptyAvailability);
  const [imageForm, setImageForm] = useState(emptyImage);

  const loadHotel = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const nextHotel = await getHotel(hotelId);
      setHotel(nextHotel);
      setRateForm((current) => ({ ...current, room_type_id: current.room_type_id || nextHotel.room_types[0]?.id || "" }));
      setAvailabilityForm((current) => ({ ...current, room_type_id: current.room_type_id || nextHotel.room_types[0]?.id || "" }));
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to load hotel");
    } finally {
      setLoading(false);
    }
  }, [hotelId]);

  useEffect(() => {
    void loadHotel();
  }, [loadHotel]);

  async function handleHotelSubmit(payload: HotelPayload) {
    setSaving(true);
    setError(null);
    try {
      await updateHotel(hotelId, payload);
      setEditOpen(false);
      await loadHotel();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to update hotel");
    } finally {
      setSaving(false);
    }
  }

  async function handleRoomTypeSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setSaving(true);
    setError(null);
    try {
      const payload: HotelRoomTypePayload = {
        name: roomTypeForm.name,
        occupancy: Number(roomTypeForm.occupancy || 1),
        description: roomTypeForm.description || null
      };
      await createRoomType(hotelId, payload);
      setRoomTypeForm(emptyRoomType);
      await loadHotel();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to save room type");
    } finally {
      setSaving(false);
    }
  }

  async function handleRateSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setSaving(true);
    setError(null);
    try {
      const payload: HotelRatePayload = {
        starts_on: rateForm.starts_on,
        ends_on: rateForm.ends_on,
        currency: rateForm.currency,
        base_rate: rateForm.base_rate,
        markup_percent: rateForm.markup_percent,
        availability: rateForm.availability ? Number(rateForm.availability) : null
      };
      await createHotelRate(hotelId, rateForm.room_type_id, payload);
      setRateForm((current) => ({ ...emptyRate, room_type_id: current.room_type_id }));
      await loadHotel();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to save rate");
    } finally {
      setSaving(false);
    }
  }

  async function handleAvailabilitySubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setSaving(true);
    setError(null);
    try {
      const payload: HotelAvailabilityPayload = {
        date: availabilityForm.date,
        available_rooms: Number(availabilityForm.available_rooms || 0),
        stop_sell: availabilityForm.stop_sell
      };
      await createHotelAvailability(hotelId, availabilityForm.room_type_id, payload);
      setAvailabilityForm((current) => ({ ...emptyAvailability, room_type_id: current.room_type_id }));
      await loadHotel();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to save availability");
    } finally {
      setSaving(false);
    }
  }

  async function handleImageSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setSaving(true);
    setError(null);
    try {
      const payload: HotelImagePayload = {
        url: imageForm.url,
        alt_text: imageForm.alt_text || null,
        position: Number(imageForm.position || 0)
      };
      await createHotelImage(hotelId, payload);
      setImageForm(emptyImage);
      await loadHotel();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to save image");
    } finally {
      setSaving(false);
    }
  }

  if (loading && !hotel) {
    return <div className="min-h-screen bg-background p-6 text-muted-foreground">Loading hotel...</div>;
  }

  if (!hotel) {
    return (
      <div className="min-h-screen bg-background p-6">
        <Link className="inline-flex items-center gap-2 text-sm text-muted-foreground hover:text-foreground" href="/hotels">
          <ArrowLeft className="h-4 w-4" />
          Hotels
        </Link>
        <div className="mt-6 rounded-lg border border-red-200 bg-red-50 p-4 text-sm text-red-700 dark:border-red-900 dark:bg-red-950 dark:text-red-200">
          {error ?? "Hotel not found"}
        </div>
      </div>
    );
  }

  const rateRows = hotel.room_types.flatMap((roomType) =>
    roomType.seasonal_rates.map((rate) => ({ roomType, rate })),
  );
  const availabilityRows = hotel.room_types.flatMap((roomType) =>
    roomType.availability.map((availability) => ({ roomType, availability })),
  );

  return (
    <div className="min-h-screen bg-background">
      <header className="border-b border-border bg-card/70 px-4 py-5 md:px-6">
        <div className="flex flex-col gap-4 md:flex-row md:items-center md:justify-between">
          <div>
            <Link className="inline-flex items-center gap-2 text-sm text-muted-foreground hover:text-foreground" href="/hotels">
              <ArrowLeft className="h-4 w-4" />
              Hotels
            </Link>
            <div className="mt-2 flex items-center gap-3">
              <h1 className="text-2xl font-semibold tracking-tight">{hotel.name}</h1>
              <Badge tone={hotel.is_active ? "green" : "neutral"}>{hotel.is_active ? "Active" : "Inactive"}</Badge>
            </div>
            <p className="text-sm text-muted-foreground">{hotel.destination}</p>
          </div>
          <div className="flex gap-2">
            <Button variant="outline" onClick={loadHotel} disabled={loading}>
              <RefreshCw className="h-4 w-4" />
              Refresh
            </Button>
            <Button onClick={() => setEditOpen(true)}>Edit hotel</Button>
          </div>
        </div>
      </header>

      <main className="space-y-4 p-4 md:p-6">
        {error ? <div className="rounded-lg border border-red-200 bg-red-50 p-3 text-sm text-red-700 dark:border-red-900 dark:bg-red-950 dark:text-red-200">{error}</div> : null}

        <section className="grid gap-4 lg:grid-cols-[0.8fr_1.2fr]">
          <div className="rounded-lg border border-border bg-card p-4">
            <h2 className="font-semibold">Profile</h2>
            <dl className="mt-4 space-y-3 text-sm">
              <div className="flex justify-between gap-4">
                <dt className="text-muted-foreground">Rating</dt>
                <dd>{hotel.star_rating ? `${hotel.star_rating} star` : "-"}</dd>
              </div>
              <div className="flex justify-between gap-4">
                <dt className="text-muted-foreground">Address</dt>
                <dd className="text-right">{hotel.address || "-"}</dd>
              </div>
              <div className="flex justify-between gap-4">
                <dt className="text-muted-foreground">Room types</dt>
                <dd>{hotel.room_types.length}</dd>
              </div>
            </dl>
            <div className="mt-4 flex flex-wrap gap-2">
              {hotel.amenities.length ? hotel.amenities.map((amenity) => <Badge key={amenity}>{amenity}</Badge>) : <span className="text-sm text-muted-foreground">No amenities</span>}
            </div>
            <p className="mt-4 text-sm text-muted-foreground">{hotel.description || "No description added."}</p>
          </div>

          <div className="rounded-lg border border-border bg-card p-4">
            <h2 className="font-semibold">Images</h2>
            <form className="mt-4 grid gap-3 md:grid-cols-[1fr_1fr_100px_auto]" onSubmit={handleImageSubmit}>
              <Input required placeholder="Image URL" value={imageForm.url} onChange={(event) => setImageForm((current) => ({ ...current, url: event.target.value }))} />
              <Input placeholder="Alt text" value={imageForm.alt_text} onChange={(event) => setImageForm((current) => ({ ...current, alt_text: event.target.value }))} />
              <Input min="0" type="number" value={imageForm.position} onChange={(event) => setImageForm((current) => ({ ...current, position: Number(event.target.value) }))} />
              <Button type="submit" disabled={saving}>
                <Plus className="h-4 w-4" />
                Add
              </Button>
            </form>
            <div className="mt-4 grid gap-3 md:grid-cols-3">
              {hotel.images.length ? (
                hotel.images.map((image) => (
                  <div key={image.id} className="overflow-hidden rounded-md border border-border">
                    <img alt={image.alt_text || hotel.name} className="h-32 w-full object-cover" src={image.url} />
                    <div className="flex items-center justify-between p-2 text-sm">
                      <span className="truncate text-muted-foreground">{image.alt_text || "Hotel image"}</span>
                      <Button variant="ghost" size="sm" onClick={() => void deleteHotelImage(hotelId, image.id).then(loadHotel)}>
                        <Trash2 className="h-4 w-4" />
                      </Button>
                    </div>
                  </div>
                ))
              ) : (
                <p className="text-sm text-muted-foreground">No images added.</p>
              )}
            </div>
          </div>
        </section>

        <section className="rounded-lg border border-border bg-card p-4">
          <h2 className="font-semibold">Room Types</h2>
          <form className="mt-4 grid gap-3 md:grid-cols-[1fr_120px_1fr_auto]" onSubmit={handleRoomTypeSubmit}>
            <Input required placeholder="Deluxe Room" value={roomTypeForm.name} onChange={(event) => setRoomTypeForm((current) => ({ ...current, name: event.target.value }))} />
            <Input min="1" type="number" value={roomTypeForm.occupancy} onChange={(event) => setRoomTypeForm((current) => ({ ...current, occupancy: Number(event.target.value) }))} />
            <Input placeholder="Description" value={roomTypeForm.description} onChange={(event) => setRoomTypeForm((current) => ({ ...current, description: event.target.value }))} />
            <Button type="submit" disabled={saving}>
              <Plus className="h-4 w-4" />
              Add room
            </Button>
          </form>
          <div className="mt-4 space-y-3">
            {hotel.room_types.length ? (
              hotel.room_types.map((roomType) => (
                <div key={roomType.id} className="rounded-md border border-border p-3">
                  <div className="flex items-start justify-between gap-3">
                    <div>
                      <div className="font-medium">{roomType.name}</div>
                      <div className="text-sm text-muted-foreground">Occupancy {roomType.occupancy} · {roomType.description || "No description"}</div>
                    </div>
                    <Button variant="ghost" size="sm" onClick={() => void deleteRoomType(hotelId, roomType.id).then(loadHotel)}>
                      <Trash2 className="h-4 w-4" />
                    </Button>
                  </div>
                </div>
              ))
            ) : (
              <p className="text-sm text-muted-foreground">No room types added.</p>
            )}
          </div>
        </section>

        <section className="rounded-lg border border-border bg-card p-4">
          <h2 className="font-semibold">Rate Management</h2>
          <form className="mt-4 grid gap-3 md:grid-cols-[1fr_150px_150px_120px_130px_130px_130px_auto]" onSubmit={handleRateSubmit}>
            <Select required value={rateForm.room_type_id} onChange={(event) => setRateForm((current) => ({ ...current, room_type_id: event.target.value }))}>
              <option value="">Room type</option>
              {hotel.room_types.map((roomType) => (
                <option key={roomType.id} value={roomType.id}>
                  {roomType.name}
                </option>
              ))}
            </Select>
            <Input required type="date" value={rateForm.starts_on} onChange={(event) => setRateForm((current) => ({ ...current, starts_on: event.target.value }))} />
            <Input required type="date" value={rateForm.ends_on} onChange={(event) => setRateForm((current) => ({ ...current, ends_on: event.target.value }))} />
            <Input value={rateForm.currency} onChange={(event) => setRateForm((current) => ({ ...current, currency: event.target.value.toUpperCase() }))} />
            <Input required min="0" step="0.01" type="number" placeholder="Rate" value={rateForm.base_rate} onChange={(event) => setRateForm((current) => ({ ...current, base_rate: event.target.value }))} />
            <Input min="0" step="0.001" type="number" placeholder="Markup %" value={rateForm.markup_percent} onChange={(event) => setRateForm((current) => ({ ...current, markup_percent: event.target.value }))} />
            <Input min="0" type="number" placeholder="Rooms" value={rateForm.availability} onChange={(event) => setRateForm((current) => ({ ...current, availability: event.target.value }))} />
            <Button type="submit" disabled={saving || !hotel.room_types.length}>
              Add rate
            </Button>
          </form>
          <div className="mt-4 overflow-x-auto">
            <table className="w-full min-w-[820px] border-collapse text-sm">
              <thead className="bg-muted/60 text-left text-muted-foreground">
                <tr>
                  <th className="px-3 py-2 font-medium">Room</th>
                  <th className="px-3 py-2 font-medium">Dates</th>
                  <th className="px-3 py-2 font-medium">Rate</th>
                  <th className="px-3 py-2 font-medium">Markup</th>
                  <th className="px-3 py-2 font-medium">Availability</th>
                  <th className="px-3 py-2 text-right font-medium">Actions</th>
                </tr>
              </thead>
              <tbody>
                {rateRows.length ? (
                  rateRows.map(({ roomType, rate }) => (
                      <tr key={rate.id} className="border-t border-border">
                        <td className="px-3 py-2">{roomType.name}</td>
                        <td className="px-3 py-2">{rate.starts_on} - {rate.ends_on}</td>
                        <td className="px-3 py-2">{rate.currency} {rate.base_rate}</td>
                        <td className="px-3 py-2">{rate.markup_percent}%</td>
                        <td className="px-3 py-2">{rate.availability ?? "-"}</td>
                        <td className="px-3 py-2 text-right">
                          <Button variant="ghost" size="sm" onClick={() => void deleteHotelRate(hotelId, roomType.id, rate.id).then(loadHotel)}>
                            <Trash2 className="h-4 w-4" />
                          </Button>
                        </td>
                      </tr>
                    ))
                ) : (
                  <tr>
                    <td className="px-3 py-8 text-center text-muted-foreground" colSpan={6}>
                      No seasonal rates.
                    </td>
                  </tr>
                )}
              </tbody>
            </table>
          </div>
        </section>

        <section className="rounded-lg border border-border bg-card p-4">
          <h2 className="font-semibold">Availability</h2>
          <form className="mt-4 grid gap-3 md:grid-cols-[1fr_160px_140px_140px_auto]" onSubmit={handleAvailabilitySubmit}>
            <Select required value={availabilityForm.room_type_id} onChange={(event) => setAvailabilityForm((current) => ({ ...current, room_type_id: event.target.value }))}>
              <option value="">Room type</option>
              {hotel.room_types.map((roomType) => (
                <option key={roomType.id} value={roomType.id}>
                  {roomType.name}
                </option>
              ))}
            </Select>
            <Input required type="date" value={availabilityForm.date} onChange={(event) => setAvailabilityForm((current) => ({ ...current, date: event.target.value }))} />
            <Input required min="0" type="number" placeholder="Rooms" value={availabilityForm.available_rooms} onChange={(event) => setAvailabilityForm((current) => ({ ...current, available_rooms: event.target.value }))} />
            <Select value={String(availabilityForm.stop_sell)} onChange={(event) => setAvailabilityForm((current) => ({ ...current, stop_sell: event.target.value === "true" }))}>
              <option value="false">Open</option>
              <option value="true">Stop sell</option>
            </Select>
            <Button type="submit" disabled={saving || !hotel.room_types.length}>
              Add
            </Button>
          </form>
          <div className="mt-4 grid gap-2 md:grid-cols-2 xl:grid-cols-3">
            {availabilityRows.length ? (
              availabilityRows.map(({ roomType, availability }) => (
                <div key={availability.id} className="flex items-center justify-between gap-3 rounded-md border border-border p-3 text-sm">
                  <div>
                    <div className="font-medium">{roomType.name}</div>
                    <div className="text-muted-foreground">{availability.date} · {availability.available_rooms} rooms</div>
                  </div>
                  <div className="flex items-center gap-2">
                    <Badge tone={availability.stop_sell ? "red" : "green"}>{availability.stop_sell ? "Stop sell" : "Open"}</Badge>
                    <Button variant="ghost" size="sm" onClick={() => void deleteHotelAvailability(hotelId, roomType.id, availability.id).then(loadHotel)}>
                      <Trash2 className="h-4 w-4" />
                    </Button>
                  </div>
                </div>
              ))
            ) : (
              <p className="text-sm text-muted-foreground">No availability records.</p>
            )}
          </div>
        </section>
      </main>

      <HotelFormDialog open={editOpen} hotel={hotel} saving={saving} onClose={() => setEditOpen(false)} onSubmit={handleHotelSubmit} />
    </div>
  );
}
