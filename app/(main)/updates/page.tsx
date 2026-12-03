import type { Metadata } from "next";
import { PageHead, Empty } from "@/components/site/PageHead";
export const metadata: Metadata = { title: "Updates" };
export default function Page() {
  return (<><PageHead kicker="From the organisers" title="Updates" /><Empty title="No updates yet">Announcements from DSYM Karol Bagh will be posted here.</Empty></>);
}
