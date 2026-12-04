import type { Metadata } from "next";
import { Suspense } from "react";
import { LoginForm } from "./LoginForm";

export const metadata: Metadata = { title: "Sign in", robots: { index: false } };

export default function LoginPage() {
  return (
    <div className="border-2 border-navy bg-paper-2 p-6 shadow-print sm:p-8">
      <h1 className="m-0 mb-1 font-display text-5xl leading-none font-black text-navy uppercase misreg">Sign in</h1>
      <p className="m-0 mb-6 text-muted">For organisers and team managers.</p>
      <Suspense><LoginForm /></Suspense>
    </div>
  );
}
