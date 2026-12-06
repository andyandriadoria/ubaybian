import app from './index.js';
import { corsHeaders, json, withCors } from './http.js';
import { LAUNCH_BASELINE_KEY } from './launch-baseline.js';

const VERSION = '0.9.4';
let baselineSnapshot = null;
let baselineInflight = null;

function isSetupRequest(request) {
  const url = new URL(request.url);
  const path = url.pathname.replace(/\/+$/, '') || '/';
  return request.method === 'POST' && path === '/v1/setup';
}

// Production release must never re-run the historical destructive launch reset.
export async function readProductionLaunchBaseline(env) {
  const row=await env.DB.prepare('SELECT reset_at FROM launch_resets WHERE reset_key = ?').bind(LAUNCH_BASELINE_KEY).first();
  if(!row) throw new Error('Historical launch marker missing; manual investigation required.');
  return {alreadyApplied:true,ready:true,resetAt:Number(row.reset_at||0)};
}

async function productionLaunchBaseline(env) {
  if (baselineSnapshot) return baselineSnapshot;
  if (baselineInflight) return baselineInflight;

  baselineInflight = readProductionLaunchBaseline(env)
    .then((result) => {
      // The launch reset is immutable once applied. Keep it in isolate memory so normal
      // API requests do not query launch_resets repeatedly for the lifetime of this Worker.
      if (result?.applied || result?.alreadyApplied) baselineSnapshot = result;
      return result;
    })
    .finally(() => { baselineInflight = null; });

  return baselineInflight;
}

async function patchHealthResponse(request, response, baseline) {
  const url = new URL(request.url);
  const path = url.pathname.replace(/\/+$/, '') || '/';
  if (request.method !== 'GET' || path !== '/v1/health' || !response.ok) return response;

  try {
    const payload = await response.clone().json();
    payload.version = VERSION;
    payload.db = payload.db || {};
    payload.db.launchBaselineApplied = Boolean(baseline?.applied || baseline?.alreadyApplied);
    payload.db.launchBaselineResetAt = Number(baseline?.resetAt || 0) || null;
    return new Response(JSON.stringify(payload), {
      status: response.status,
      statusText: response.statusText,
      headers: response.headers,
    });
  } catch {
    return response;
  }
}

export default {
  async fetch(request, env, ctx) {
    if (request.method === 'OPTIONS' || isSetupRequest(request)) {
      return app.fetch(request, env, ctx);
    }

    let cors = {};
    try {
      cors = corsHeaders(request, env);
      const baseline = await productionLaunchBaseline(env);
      const response = await app.fetch(request, env, ctx);
      return await patchHealthResponse(request, response, baseline);
    } catch (error) {
      console.error('PRODUCTION_LAUNCH_BASELINE_FAILED', error);
      return withCors(json({
        code: 'LAUNCH_BASELINE_FAILED',
        message: 'Persiapan data awal UbayBian belum selesai. Coba lagi sebentar.',
      }, 503), cors);
    }
  },
};
