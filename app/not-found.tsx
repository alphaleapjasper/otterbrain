import { EmptyPage } from "@/components/ui/empty-page";

export default function NotFound() {
  return <EmptyPage pose="oops" heading="This bend in the river doesn’t exist" body="The link may be old or mistyped." action={{ href: "/learn", label: "Back to the river" }} />;
}
