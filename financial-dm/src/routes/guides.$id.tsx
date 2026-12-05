import { createFileRoute, notFound } from "@tanstack/react-router";
import GuidePage from "~/components/guides/GuidePage";
import { guideById } from "~/lib/guides";
import { BRAND_NAME } from "~/lib/brand";

/**
 * Public but unlisted: /guides/<id>. Not linked from navigation and marked
 * noindex. Whether a visitor must give their details first is the quiz's
 * job, not this page's.
 */
export const Route = createFileRoute("/guides/$id")({
  loader: ({ params }) => {
    const page = guideById(params.id);
    if (!page) throw notFound();
    return { page };
  },
  head: ({ loaderData }) => ({
    meta: [
      { name: "robots", content: "noindex, nofollow" },
      { title: loaderData ? `${loaderData.page.title} · ${BRAND_NAME}` : `Free guide · ${BRAND_NAME}` },
      { name: "description", content: loaderData?.page.subtitle ?? "" },
    ],
  }),
  component: GuideRoute,
});

function GuideRoute() {
  const { page } = Route.useLoaderData();
  return <GuidePage page={page} />;
}
