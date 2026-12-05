"use client";

import Link from "next/link";
import { useActionState, useEffect, useRef, useState, startTransition } from "react";
import imageCompression from "browser-image-compression";
import { createReport } from "@/lib/reports/resident-actions";
import { initialState } from "@/lib/action-state";
import { BLOCKAGE_LABELS, CATEGORIES, CATEGORY_LABELS, PILE_LABELS, PUROKS } from "@/lib/constants";
import { Alert } from "@/components/ui/Alert";
import { Button, buttonClass } from "@/components/ui/Button";
import { SelectField, TextArea, TextField } from "@/components/ui/Field";

type Choice = { value: string; label: string };

/** A row of big tappable options (radio buttons styled as chips), easy to use on a phone. */
function ChoiceGroup({ name, legend, options, errors, defaultValue }: {
  name: string;
  legend: string;
  options: Choice[];
  errors?: string[];
  defaultValue?: string;
}) {
  return (
    <fieldset>
      <legend className="text-sm font-medium text-gray-800">{legend}</legend>
      <div className={`mt-2 grid gap-2 ${options.length === 2 ? "grid-cols-2" : "grid-cols-1 sm:grid-cols-2"}`}>
        {options.map((o) => (
          <label
            key={o.value}
            className="flex cursor-pointer items-center gap-2 rounded-lg border border-gray-300 bg-white px-3 py-2.5 text-sm has-[:checked]:border-brand-600 has-[:checked]:bg-brand-50 has-[:checked]:font-semibold has-[:checked]:text-brand-900"
          >
            <input type="radio" name={name} value={o.value} defaultChecked={o.value === defaultValue} className="accent-brand-600" />
            {o.label}
          </label>
        ))}
      </div>
      {errors?.map((e) => (
        <p key={e} className="mt-1 text-xs font-medium text-red-600">{e}</p>
      ))}
    </fieldset>
  );
}

const yesNo: Choice[] = [
  { value: "yes", label: "Yes" },
  { value: "no", label: "No" },
];

type Gps = { lat: number; lng: number; accuracy: number };

export function ReportForm() {
  const [state, dispatch, pending] = useActionState(createReport, initialState);
  const [photo, setPhoto] = useState<File | null>(null);
  const [preview, setPreview] = useState<string | null>(null);
  const [compressing, setCompressing] = useState(false);
  const [photoError, setPhotoError] = useState<string | null>(null);
  const [gps, setGps] = useState<Gps | null>(null);
  const [gpsStatus, setGpsStatus] = useState<"idle" | "loading" | "error">("idle");
  const [gpsError, setGpsError] = useState<string | null>(null);
  const formRef = useRef<HTMLFormElement>(null);
  const e = state.fieldErrors ?? {};

  useEffect(() => () => {
    if (preview) URL.revokeObjectURL(preview);
  }, [preview]);

  async function onPhotoChange(ev: React.ChangeEvent<HTMLInputElement>) {
    const file = ev.target.files?.[0];
    setPhotoError(null);
    if (!file) return;
    if (!file.type.startsWith("image/")) {
      setPhotoError("Please choose an image file.");
      return;
    }
    setCompressing(true);
    try {
      // Shrink to under 1 MB so it uploads fast on mobile data and fits the free storage plan.
      const compressed = await imageCompression(file, {
        maxSizeMB: 0.9,
        maxWidthOrHeight: 1600,
        useWebWorker: true,
        fileType: "image/jpeg",
      });
      setPhoto(new File([compressed], "before.jpg", { type: "image/jpeg" }));
      setPreview(URL.createObjectURL(compressed));
    } catch {
      setPhotoError("We could not read this photo. Try taking it again.");
    } finally {
      setCompressing(false);
    }
  }

  function pinLocation() {
    if (!("geolocation" in navigator)) {
      setGpsStatus("error");
      setGpsError("This phone or browser cannot share its location. Please type a landmark instead.");
      return;
    }
    setGpsStatus("loading");
    setGpsError(null);
    navigator.geolocation.getCurrentPosition(
      (pos) => {
        setGps({ lat: pos.coords.latitude, lng: pos.coords.longitude, accuracy: pos.coords.accuracy });
        setGpsStatus("idle");
      },
      (err) => {
        setGpsStatus("error");
        setGpsError(
          err.code === err.PERMISSION_DENIED
            ? "Location permission was denied. Allow it in your browser settings, or type a landmark."
            : "Could not get your location. Move to an open area and try again, or type a landmark.",
        );
      },
      { enableHighAccuracy: true, timeout: 15000, maximumAge: 60000 },
    );
  }

  function onSubmit(ev: React.FormEvent<HTMLFormElement>) {
    ev.preventDefault();
    if (!photo) {
      setPhotoError("A photo is required.");
      return;
    }
    const fd = new FormData(ev.currentTarget);
    fd.set("photo", photo);
    if (gps) {
      fd.set("latitude", String(gps.lat));
      fd.set("longitude", String(gps.lng));
    }
    startTransition(() => dispatch(fd));
  }

  if (state.ok && state.data?.tracking_code) {
    return (
      <div className="space-y-4 text-center">
        <Alert tone="success">Your report was sent to the barangay. Salamat!</Alert>
        <div className="rounded-xl border-2 border-dashed border-brand-500 bg-brand-50 p-6">
          <p className="text-sm text-gray-600">Your tracking code</p>
          <p className="mt-1 font-mono text-3xl font-bold tracking-widest text-brand-900">{state.data.tracking_code}</p>
          <p className="mt-2 text-xs text-gray-500">Save this code. Anyone can use it to check the status.</p>
        </div>
        <div className="flex flex-col gap-2 sm:flex-row sm:justify-center">
          <Link href="/my-reports" className={buttonClass("primary")}>See my reports</Link>
          <Link href={`/track?code=${state.data.tracking_code}`} className={buttonClass("secondary")}>Open tracking page</Link>
        </div>
      </div>
    );
  }

  return (
    <form ref={formRef} onSubmit={onSubmit} className="space-y-6" noValidate>
      {state.message && !state.ok && <Alert tone="error">{state.message}</Alert>}

      {/* 1. Photo */}
      <section className="space-y-2">
        <h2 className="font-semibold text-brand-900">1. Photo</h2>
        <label className="flex cursor-pointer flex-col items-center justify-center gap-2 rounded-xl border-2 border-dashed border-gray-300 bg-white p-4 text-center hover:border-brand-500">
          {preview ? (
            // eslint-disable-next-line @next/next/no-img-element
            <img src={preview} alt="Selected photo" className="max-h-64 rounded-lg object-contain" />
          ) : (
            <>
              <span className="text-3xl" aria-hidden>📷</span>
              <span className="text-sm font-semibold text-brand-700">Take or choose a photo</span>
              <span className="text-xs text-gray-500">Show the drain or the garbage clearly</span>
            </>
          )}
          <input type="file" accept="image/*" capture="environment" className="sr-only" onChange={onPhotoChange} />
        </label>
        {compressing && <p className="text-xs text-gray-500">Making the photo smaller for upload…</p>}
        {photo && !compressing && (
          <p className="text-xs text-gray-500">Ready to upload ({Math.round(photo.size / 1024)} KB). Tap the photo to change it.</p>
        )}
        {(photoError || e.photo) && <p className="text-xs font-medium text-red-600">{photoError ?? e.photo?.[0]}</p>}
        <label className="flex items-start gap-2 text-sm text-gray-700">
          <input type="checkbox" name="privacy_flag" className="mt-1 accent-brand-600" />
          The photo shows people&apos;s faces or vehicle plate numbers (officials will blur them before sharing)
        </label>
      </section>

      {/* 2. Location */}
      <section className="space-y-3">
        <h2 className="font-semibold text-brand-900">2. Location</h2>
        <div className="flex flex-col gap-2 sm:flex-row sm:items-center">
          <Button type="button" variant="secondary" onClick={pinLocation} loading={gpsStatus === "loading"}>
            {gps ? "Update GPS pin" : "📍 Use my current location"}
          </Button>
          {gps && (
            <span className="text-xs text-green-700">
              Pinned: {gps.lat.toFixed(5)}, {gps.lng.toFixed(5)} (±{Math.round(gps.accuracy)} m)
            </span>
          )}
        </div>
        {gpsError && <p className="text-xs font-medium text-amber-700">{gpsError}</p>}
        <SelectField
          label="Purok"
          name="purok"
          placeholder="Choose the purok"
          options={PUROKS.map((p) => ({ value: p, label: p }))}
          errors={e.purok}
        />
        <TextField
          label="Landmark"
          name="landmark"
          placeholder="e.g. Beside the chapel on the main road"
          hint={gps ? "Optional, but it helps the crew find the spot" : "Required if you did not pin GPS"}
          errors={e.landmark}
        />
      </section>

      {/* 3. Checklist */}
      <section className="space-y-5">
        <h2 className="font-semibold text-brand-900">3. What did you see?</h2>
        <ChoiceGroup
          name="reported_category"
          legend="Type of problem"
          options={CATEGORIES.map((c) => ({ value: c, label: CATEGORY_LABELS[c] }))}
          errors={e.reported_category}
        />
        <ChoiceGroup
          name="blockage"
          legend="Is a drain or canal blocked?"
          options={Object.entries(BLOCKAGE_LABELS).map(([value, label]) => ({ value, label }))}
          errors={e.blockage}
        />
        <ChoiceGroup name="water_pooling" legend="Is water already pooling or flooding?" options={yesNo} errors={e.water_pooling} />
        <ChoiceGroup
          name="pile_size"
          legend="How much garbage?"
          options={Object.entries(PILE_LABELS).map(([value, label]) => ({ value, label }))}
          errors={e.pile_size}
        />
        <ChoiceGroup name="near_waterway" legend="Is it near a drain, canal, creek or river?" options={yesNo} errors={e.near_waterway} />
      </section>

      {/* 4. Note */}
      <section className="space-y-3">
        <h2 className="font-semibold text-brand-900">4. Short note</h2>
        <TextArea
          label="Describe the problem (English or Filipino)"
          name="note"
          maxLength={500}
          placeholder="e.g. Barado ang kanal, umaapaw kapag umuulan."
          errors={e.note}
        />
        <ChoiceGroup
          name="report_language"
          legend="Language for the formal report"
          defaultValue="en"
          options={[
            { value: "en", label: "English" },
            { value: "fil", label: "Filipino" },
          ]}
        />
      </section>

      <Button type="submit" className="w-full sm:w-auto" loading={pending} disabled={compressing}>
        {pending ? "Sending report…" : "Send report"}
      </Button>
    </form>
  );
}
