import Link from "next/link";

const steps = [
  { title: "1. Snap & pin", text: "Take a photo of the clogged drain or dump site, pin the location, and answer three quick questions." },
  { title: "2. AI sorts it", text: "An AI image model suggests the waste type and our triage rules set the urgency and flood risk." },
  { title: "3. Barangay acts", text: "Officials verify the report, schedule a cleanup crew, and upload an after photo when it's cleared." },
  { title: "4. You follow up", text: "Use your tracking code to see every step, then rate the response." },
];

export default function Home() {
  return (
    <div className="space-y-10">
      <section className="overflow-hidden rounded-2xl bg-brand-900 px-6 py-10 text-white sm:px-10 sm:py-14">
        <p className="text-sm font-semibold uppercase tracking-widest text-brand-100">Bantay Kanal · Drain Watch</p>
        <h1 className="mt-3 max-w-2xl text-3xl font-bold leading-tight sm:text-4xl">
          See a clogged drain or illegal dumping? Report it before the next heavy rain.
        </h1>
        <p className="mt-4 max-w-xl text-brand-100">
          Send a photo and a location to your barangay. Track it from report to cleanup with a single code.
        </p>
        <div className="mt-6 flex flex-col gap-3 sm:flex-row">
          <Link href="/report/new" className="rounded-lg bg-white px-5 py-3 text-center font-semibold text-brand-900 hover:bg-brand-50">
            Report a problem
          </Link>
          <Link href="/track" className="rounded-lg border border-white/40 px-5 py-3 text-center font-semibold hover:bg-white/10">
            Track a report
          </Link>
        </div>
      </section>

      <section>
        <h2 className="mb-4 text-xl font-bold text-brand-900">How it works</h2>
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
          {steps.map((s) => (
            <div key={s.title} className="rounded-xl border border-gray-200 bg-white p-5">
              <h3 className="font-semibold text-brand-700">{s.title}</h3>
              <p className="mt-2 text-sm text-gray-600">{s.text}</p>
            </div>
          ))}
        </div>
      </section>
    </div>
  );
}
