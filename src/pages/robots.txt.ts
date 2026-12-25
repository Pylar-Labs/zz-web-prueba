import type { APIRoute } from "astro";
import { robotsTxt } from "@/lib/seo";

export const GET: APIRoute = ({ site }) => new Response(robotsTxt(site));
