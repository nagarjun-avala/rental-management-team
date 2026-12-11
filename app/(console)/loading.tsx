import { PageSkeleton } from "@/components/loading";

/** Shown while a console page's code loads; the page's own skeletons take over once it renders. */
export default function Loading() {
  return <PageSkeleton />;
}
