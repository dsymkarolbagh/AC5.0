import type { Metadata } from "next";
import { PageHead, Empty } from "@/components/site/PageHead";
export const metadata: Metadata = { title: "Fixtures & results" };
export default function Page() {
  return (<><PageHead kicker="31 matches · one pitch" title="Fixtures & results" /><Empty title="No fixtures yet">Fixtures appear here once the 16 teams are drawn into groups.</Empty></>);
}
