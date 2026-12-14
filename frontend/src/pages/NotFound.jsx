import { Link } from "react-router-dom";
import { Compass } from "lucide-react";
import { Page, EmptyState } from "@/components/Page";

export default function NotFound() {
  return (
    <Page title="Page not found" testId="not-found-page">
      <EmptyState icon={Compass} title="This page doesn't exist" text="Head back to the marketplace to keep swapping skills." action={<Link to="/marketplace" className="btn-primary" data-testid="not-found-marketplace-link">Open Marketplace</Link>} />
    </Page>
  );
}
