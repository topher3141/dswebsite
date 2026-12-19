import { permanentRedirect } from "next/navigation";

type Props = { params: Promise<{ id: string }> };

// Preserve links already shared on Facebook, but use /shop as the canonical item path.
// Existing /tvs/[id]/image and /tvs/admin routes remain independent.
export default async function OldTvProductRedirect({ params }: Props) {
  const { id } = await params;
  permanentRedirect(`/shop/${encodeURIComponent(id)}`);
}
