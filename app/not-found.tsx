import Link from "next/link";
import { buttonClass } from "@/components/ui/button-styles";

export default function NotFound() {
  return (
    <div className="mx-auto max-w-md rounded-xl border border-gray-200 bg-white p-6 text-center">
      <h1 className="text-lg font-bold text-brand-900">Page not found</h1>
      <p className="mt-2 text-sm text-gray-600">The page or report you are looking for does not exist or was deleted.</p>
      <Link href="/" className={buttonClass("primary", "mt-4")}>
        Go to the home page
      </Link>
    </div>
  );
}
