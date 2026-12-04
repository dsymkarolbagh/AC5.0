import type { Metadata } from "next";
import { PasswordForm } from "./PasswordForm";

export const metadata: Metadata = { title: "Set your password", robots: { index: false } };

export default function PasswordPage() {
  return (
    <div className="border-2 border-navy bg-paper-2 p-6 shadow-print sm:p-8">
      <h1 className="m-0 mb-1 font-display text-5xl leading-none font-black text-navy uppercase misreg">New password</h1>
      <p className="m-0 mb-6 text-muted">Choose a password only you know. You&apos;ll use it from now on.</p>
      <PasswordForm />
    </div>
  );
}
