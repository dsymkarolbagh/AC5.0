import type { Metadata } from "next";
import { PageHead, Empty } from "@/components/site/PageHead";
export const metadata: Metadata = { title: "Live" };
export default function Page() {
  return (<><PageHead kicker="Live from ClayGrounds" title="Live" /><Empty title="Not live yet">The stream and live scores start on match day, 24 Jan 2027. Kick-off 9:00 am.</Empty></>);
}
