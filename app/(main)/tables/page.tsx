import type { Metadata } from "next";
import { PageHead, Empty } from "@/components/site/PageHead";
export const metadata: Metadata = { title: "Tables" };
export default function Page() {
  return (<><PageHead kicker="Groups A–D · top 2 qualify" title="Tables" /><Empty title="Tables fill on match day">Group tables, the knockout bracket and the leaderboards appear once the draw is made and results come in.</Empty></>);
}
