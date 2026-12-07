import { onRequest as apiHandler, runScheduledInventoryReports } from "../functions/api/[[path]].js";

export default {
  async fetch(request, env, ctx) {
    const url = new URL(request.url);
    if (url.pathname === "/health") {
      return new Response(JSON.stringify({ ok: true, service: "amazon-supply-workbench", ui_version: "outbound-direct-edit-v6" }), {
        headers: { "content-type": "application/json;charset=utf-8", "cache-control": "no-store" }
      });
    }
    if (url.pathname.startsWith("/api")) {
      return apiHandler({ request, env, ctx, waitUntil: ctx.waitUntil.bind(ctx), passThroughOnException() {} });
    }

    const response = await env.ASSETS.fetch(request);
    const contentType = response.headers.get("content-type") || "";
    if (contentType.includes("text/html")) {
      const headers = new Headers(response.headers);
      headers.set("cache-control", "no-store, no-cache, must-revalidate, max-age=0");
      headers.set("pragma", "no-cache");
      headers.set("expires", "0");
      headers.set("x-asw-ui-build", "20261207-outbound-direct-edit-v6");
      return new Response(response.body, {
        status: response.status,
        statusText: response.statusText,
        headers
      });
    }
    // These business-document scripts used to remain stale even after a
    // successful deploy, showing internal SKU columns in already cached pages.
    // HTML and outbound document assets are always revalidated.
    if(/^\/outbound-(multi|xlsx)[^?]*\.(js|css)$/.test(url.pathname)){
      const headers=new Headers(response.headers);
      headers.set("cache-control","no-store, no-cache, must-revalidate, max-age=0");
      headers.set("pragma","no-cache");
      headers.set("expires","0");
      headers.set("x-asw-outbound-build","outbound-direct-edit-v6");
      return new Response(response.body,{status:response.status,statusText:response.statusText,headers});
    }
    return response;
  },
  async scheduled(event, env, ctx) {
    ctx.waitUntil(runScheduledInventoryReports(env, event.scheduledTime));
  }
};
