import type { Metadata } from "next";
import { PageHead, Empty } from "@/components/site/PageHead";
import { waLink } from "@/lib/content";
export const metadata: Metadata = { title: "Register your team" };
export default function Page() {
  return (<><PageHead kicker="16 places · first come, first served" title="Register your team" /><Empty title="Online registration opens soon">
    <p className="m-0 mb-4">₹3,500 per team: ₹1,000 to register, ₹2,500 at the desk on match day. Want to hold a place now?</p>
    <a href={waLink("Hi Shaun, we'd like to register a team for Augustine Championship 5.0")} target="_blank" rel="noopener" className="inline-flex min-h-12 items-center bg-red px-5 font-bold text-paper no-underline">WhatsApp Shaun</a>
  </Empty></>);
}
